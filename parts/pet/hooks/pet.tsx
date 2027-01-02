import type { ClientSurface } from 'claude-code'

import type { Brought, PetProps } from '../../../types'
import { NOTHING, kept, planned } from './bring'
import type { Show } from './bring'
import { crewPixels, muster, pitchFor, seatsFor, settled } from './crew'
import type { Crew, Room } from './crew'
import { onLight } from './daylight'
import { DONE_AT, DOWN_AT, drawn as drawnThing, heldAt } from './errand'
import type { Errand } from './errand'
import { ELBOW } from './figure'
import { OUTFITS } from './outfits'
import { FRAME_MS, STAGE_H, STAGE_ROWS, clearOf, go, isOnPet, isOnTheMove, scene, setOut } from './moves'
import type { Going } from './moves'
import { PIXEL_H, PIXEL_W, TICK_MS, clip, placeOf } from './pixels'
import type { Pose, Rest, Trick } from './pixels'
import { THINGS } from './things'

const seconds = (count: number) => Math.round((count * 1000) / TICK_MS)

/** Whether the timer goes on: the pet is in focus or at work, held, or its little ones are. */
export const isAwake = (props: PetProps, shown: Shown, isFocused: boolean, isHeld: boolean) =>
  isFocused ||
  props.isWorking ||
  isPending(props.doing) ||
  shown.pose === 'packing' ||
  // Right after an agent ends it is still directing: on a narrow stage no little one is left to keep the timer going.
  shown.pose === 'delegating' ||
  isHeld ||
  isCrewing(props, shown) ||
  // It is out for one of its things: it sees that through.
  shown.going?.errand !== undefined ||
  // A signal is on its way, or a flag has not waited long enough yet; once it has, the timer stops until you are back.
  (props.ended?.count ?? shown.seenEnd) !== shown.seenEnd ||
  shown.flag !== undefined ||
  ((shown.pose === 'cheering' || shown.pose === 'worried') && shown.tick < REACT_FOR) ||
  (isFlag(shown.pose) && shown.tick < FLAG_WAITS_AT)

/** A sign waits to be shown: a count the pet has not raised yet. Away, it waits for the person to come back. */
const isWaiting = (props: PetProps, seen = 0) => props.sign !== undefined && props.sign.count !== seen

/** A question waits for an answer, and a compaction runs until it is over: both stay up while they are pending. */
const isPending = ({ work, isOver }: PetProps['doing']) => !isOver && (work === 'asking' || work === 'packing')

/** An agent works while no turn runs: the pet directs it, and does not rest until it is done. */
const isDirecting = (props: PetProps) => !props.isWorking && props.helpers.some(helper => helper.end === undefined)

/** At rest, with nothing new to act out: it stands, sleeps, or is on a break. */
const isResting = (state: State, props: PetProps) =>
  (state.pose === 'idle' || state.pose === 'asleep' || state.quiet >= REST_BREAK_EVERY) &&
  props.won.count === state.seenWon && props.ended.count === state.seenEnd && !isPending(props.doing) && state.flag === undefined &&
  !isDirecting(props) && !isWaiting(props, state.seenSign)

const REACT_FOR = seconds(3)
const FLAG_WAITS_AT = seconds(2) // while you are away its time stands still here, so it stays up a while once you are back
const HOLD_WORK_FOR = seconds(1.5) // so a quick tool call can still be seen
const REST_BREAK_EVERY = seconds(15)
const BREAK_LASTS = seconds(8)
const NAP_AFTER = seconds(135) // when every break has had its turn twice
const WATCHES_FOR = seconds(30 * 60) // on work in the background; a server that never ends must not keep it up for good
const MUSES_FOR = seconds(10) // on one thought, then on the other
const TOO_MANY_CLICKS = 5
const CLICKS_WITHIN = seconds(1.5) // of each other

const TRICKS: Trick[] = ['hop', 'love', 'backflip', 'magic', 'wave', 'dance']

// The scenes the pet acts out while Claude works, or while an agent does. Idle, it only takes breaks: a work scene
// there would look like real work, so it never shows one.
const WORKING: ReadonlySet<Pose> = new Set<Pose>([
  ...(['thinking', 'planning', 'reading', 'searching', 'typing', 'debugging', 'running', 'testing', 'installing'] as const),
  ...(['building', 'reviewing', 'deploying', 'querying', 'browsing', 'tidying'] as const),
  ...(['training', 'evaluating', 'sorting', 'chatting', 'studying', 'delegating'] as const),
  ...(['securing', 'playing', 'wiring', 'launching', 'designing', 'publishing', 'minting'] as const),
  'asking', 'deleting', 'untangling', 'packing',
])

/** Its breaks with nothing to do: its own pastimes. */
export const BREAKS: Rest[] = ['coffee', 'football', 'guitar', 'nightowl']

export type State = {
  pose: Pose
  tick: number
  seenEnd: number
  seenDoing: number
  seenWon: number
  quiet: number // ticks with nothing to do
  deck: number[] // the breaks still to come, shuffled
  break: number // the one it is on, or took last
  sincePoke: number
  pokesInRow: number
  pokes: number
  paused?: Paused | undefined // what a click interrupted
  gaze: number
  flag?: Flag | undefined // to go up when the cheer or the worry is over
  seenStuck?: number
  seenSign?: number // the sign's count as last shown
}

type Flag = 'finished' | 'stuck'
const isFlag = (pose: Pose): pose is Flag => pose === 'finished' || pose === 'stuck'

type Paused = Pick<State, 'pose' | 'tick' | 'quiet'>

// The newest props and pointer, for the timer, which is started once.
let latest: PetProps | undefined
let isPoked = false
let gaze = 0
// The pointer on the pet: where it went down, and where it has dragged the pet since. Points of the stage, y up from the box.
type Point = { x: number; y: number }
let pressed: Point | undefined
let hand: Point | undefined
let sinceHand = 0 // frames without a word from the pointer
const DRAG = 4 // pixels, before a click is a grab
const LET_GO = 80 // frames, in case the end of a grab was never heard

// What the pet sees through to its end, and how long each takes.
const SHORT: ReadonlyMap<Pose, number> = new Map<Pose, number>([
  ...(['cheering', 'worried', ...TRICKS] as Pose[]).map((pose): [Pose, number] => [pose, REACT_FOR]),
  ['magic', seconds(4.5)],
  ['trophy', seconds(5)],
  ['rocket', seconds(9)],
  ['commit', seconds(3.5)],
  ['dizzy', seconds(4)],
  ['grumpy', seconds(3)],
  ['merged', seconds(5)],
  ['refused', seconds(3)],
  ['finished', seconds(6)],
  ['stuck', seconds(6)],
  ['limit', seconds(8)],
])
// What a click sets off. A click on one of these interrupts nothing new.
const REACTIONS: ReadonlySet<Pose> = new Set<Pose>([...TRICKS, 'dizzy', 'grumpy'])
const isShow = (pose: Pose) => pose === 'trophy' || pose === 'rocket' || pose === 'commit' || pose === 'merged' || pose === 'refused'

const to = (state: State, pose: Pose): State => (state.pose === pose ? state : { ...state, pose, tick: 0 })

/** A flag means nothing any more when a question is pending, when new work has begun, or when the red one is no longer on.
 * A green one is moot too while an agent works: the work is not done yet. */
const isMoot = (pose: Pose, props: PetProps) =>
  (isFlag(pose) &&
    (isPending(props.doing) ||
      (props.isWorking && (pose === 'finished' || !props.stuck?.isOn)) ||
      (pose === 'finished' && isDirecting(props)))) || // the work is not done while an agent still works
  (pose === 'limit' && (isPending(props.doing) || props.sign === undefined)) // a question takes the sign down; no board, no sign

/** One tick on. */
export function step(last: State, props: PetProps, isClicked = false, isAway = false, isFetching = false): State {
  const { doing, ended, isWorking, won } = props

  // A sign stands still while you are in another window: it goes on when you are back, so it is seen in full.
  if (isAway && last.pose === 'limit') {
    return { ...last, gaze }
  }

  // A flag waits while you are away: its time stands still, until you are back.
  const tick = isAway && isFlag(last.pose) ? Math.min(last.tick + 1, FLAG_WAITS_AT) : last.tick + 1
  const state: State = {
    ...last,
    tick,
    gaze,
    quiet: isWorking || isDirecting(props) || isFlag(last.pose) || props.isSpent ? 0 : last.quiet + 1,
    sincePoke: last.sincePoke + 1,
    // A question takes a sign down before it is shown: the sign is due again once the question is answered.
    ...(last.pose === 'limit' && isPending(doing) ? { seenSign: props.sign?.shown ?? 0 } : {}),
  }
  const isBusy = state.tick < (SHORT.get(state.pose) ?? 0) && !isMoot(state.pose, props)

  // While the sign is up, a win, an end of the turn and a new stuck run wait until it is down: they are shown then.
  const isSignUp = state.pose === 'limit' && isBusy

  if (!isSignUp && won.count !== state.seenWon) {
    return { ...state, pose: won.win, tick: 0, seenWon: won.count, quiet: 0, paused: undefined, flag: undefined }
  }

  if (!isSignUp && ended.count !== state.seenEnd) {
    const isGood = ended.isGood && !props.stuck?.isOn // an answer while the same run still fails is no success

    // Away, the turn ends with a flag: green for done, red for trouble.
    const flag = isAway ? (isGood ? 'finished' : 'stuck') : undefined

    // The end of the turn does not cut a show short, unless it went wrong.
    if (isGood && ((isShow(state.pose) && isBusy) || (state.paused && isShow(state.paused.pose)))) {
      return { ...state, seenEnd: ended.count, quiet: 0, flag }
    }

    return { ...state, pose: isGood ? 'cheering' : 'worried', tick: 0, seenEnd: ended.count, quiet: 0, paused: undefined, flag }
  }

  // The red flag goes up when the same kind of run has failed again and again. It waits for a question to be answered.
  const stuckCount = props.stuck?.count ?? 0
  if (!isSignUp && stuckCount !== (state.seenStuck ?? 0) && !isPending(doing)) {
    if (props.stuck?.isOn) {
      return { ...state, pose: 'stuck', tick: 0, quiet: 0, seenStuck: stuckCount, paused: undefined }
    }

    state.seenStuck = stuckCount
  }

  // A usage limit nearly spent is held up once for each new sign. It waits for a question to be answered, and for the
  // person to be in this window.
  if (isWaiting(props, state.seenSign) && !isPending(doing) && !isBusy && !isAway && props.sign !== undefined) {
    return { ...state, pose: 'limit', tick: 0, quiet: 0, seenSign: props.sign.count, paused: undefined }
  }

  // A click does nothing while the sign is up, and nothing is kept for later.
  if (isClicked && state.pose !== 'limit') {
    const pokesInRow = state.sincePoke <= CLICKS_WITHIN ? state.pokesInRow + 1 : 1
    const paused = REACTIONS.has(state.pose) ? state.paused : { pose: state.pose, tick: state.tick, quiet: state.quiet }
    const poked = { ...state, tick: 0, quiet: 0, sincePoke: 0, pokesInRow, paused }

    if (state.pose === 'asleep') {
      return { ...poked, pose: 'grumpy', paused: undefined }
    }

    if (state.pose === 'dizzy' && isBusy) {
      return { ...state, sincePoke: 0 }
    }

    if (pokesInRow >= TOO_MANY_CLICKS) {
      return { ...poked, pose: 'dizzy', pokesInRow: 0 }
    }

    return { ...poked, pose: TRICKS[state.pokes % TRICKS.length] ?? 'hop', pokes: state.pokes + 1 }
  }

  if (isBusy) {
    return state
  }

  // A question stays up until it is answered, a compaction until it is over.
  const isActive = isWorking || isPending(doing)
  const now = state.paused ? resumed(state, state.paused, doing, isActive) : state

  if (now.pose !== state.pose) {
    return now
  }

  // A turn that ended while you were away holds up its flag once the cheer or the worry is over.
  const isDirect = isDirecting(props)
  const planned = now.flag === 'finished' && isDirect ? undefined : now.flag // the green one is moot while an agent works
  if (planned !== undefined && !isActive) {
    return { ...now, pose: planned, tick: 0, quiet: 0, flag: undefined }
  }

  if (isActive) {
    return work({ ...now, quiet: 0, flag: undefined }, doing)
  }

  return isDirect ? to({ ...now, quiet: 0, flag: undefined }, 'delegating') : rest(now, props, isFetching)
}

/** After a click, back to where the pet was, unless that is over by now. */
function resumed(state: State, paused: Paused, doing: PetProps['doing'], isActive: boolean): State {
  const isShowing = paused.tick < (SHORT.get(paused.pose) ?? 0)
  const isSameWork = isActive && WORKING.has(paused.pose) && doing.count === state.seenDoing && !doing.isOver
  const isSameBreak = !isActive && paused.quiet >= REST_BREAK_EVERY

  return isShowing || isSameWork || isSameBreak ? { ...state, ...paused, paused: undefined } : { ...state, paused: undefined }
}

function work(state: State, doing: PetProps['doing']): State {
  // Each scene gets its moment before the next one, but a question to you does not wait.
  const isSettled = !WORKING.has(state.pose) || state.pose === 'thinking' || state.tick >= HOLD_WORK_FOR || doing.work === 'asking'

  if (doing.count !== state.seenDoing && !isSettled) {
    return state
  }

  if (doing.count !== state.seenDoing) {
    return { ...to(state, doing.work), seenDoing: doing.count }
  }

  // With no tool in hand it turns the work over in its mind: thinks a while, then draws up a plan.
  if (doing.isOver && (state.pose === 'thinking' || state.pose === 'planning')) {
    return state.tick < MUSES_FOR ? state : to(state, state.pose === 'thinking' ? 'planning' : 'thinking')
  }

  const isDone = doing.isOver && state.tick >= HOLD_WORK_FOR

  return isDone || !WORKING.has(state.pose) ? to(state, doing.isOver ? 'thinking' : doing.work) : state
}

function rest(state: State, props: PetProps, isFetching: boolean): State {
  // Used up, it sleeps at once: a limit that is back wakes it.
  if (props.isSpent === true) {
    return to(state, 'asleep')
  }

  // Work still runs in the background: it acts that out, for a while.
  if (props.background !== undefined && state.quiet < WATCHES_FOR) {
    return to(state, props.background)
  }

  // Out for its things, it takes no break; the next one starts a fresh order.
  if (isFetching) {
    return { ...to(state, 'idle'), deck: [], break: -1 }
  }

  if (state.quiet >= NAP_AFTER) {
    return to(state, 'asleep')
  }

  // Mostly it just stands there; now and then it takes a short break, each one once before any comes again. Each idle
  // stretch starts with a fresh order, so a deck kept from before does not change it.
  const isBreakDue = state.quiet > 0 && state.quiet % REST_BREAK_EVERY === 0
  const isKept = state.quiet > REST_BREAK_EVERY && state.deck.length > 0
  const [next = 0, ...deck] = isBreakDue ? (isKept ? state.deck : shuffled(state.break)) : [state.break, ...state.deck]
  const pose = BREAKS[next] ?? 'idle'
  const isOnBreak = state.quiet >= REST_BREAK_EVERY && state.quiet % REST_BREAK_EVERY < BREAK_LASTS

  return { ...to(state, isOnBreak ? pose : 'idle'), deck, break: next }
}

/** All the breaks in a new order, which does not begin with the last one taken. */
function shuffled(last: number): number[] {
  const deck = BREAKS.map((_, i) => ({ i, at: Math.random() }))
    .sort((a, b) => a.at - b.at)
    .map(({ i }) => i)

  return deck[0] === last ? [...deck.slice(1), last] : deck
}

type Shown = State & { going: Going; crew: Crew; room?: Room | undefined; steps?: number | undefined; show?: Show | undefined }

/** Something is going on, or still runs: then its things are out of the way. */
const isBusyWith = (props: PetProps) =>
  props.isWorking || props.background !== undefined || isPending(props.doing) || props.helpers.some(helper => helper.end === undefined)

/** Whether it is time to bring its things, in place of a break: at rest, and nothing was pushed away a moment ago. */
const isBringTime = (state: State, props: PetProps, show: Show) =>
  state.quiet + 1 < NAP_AFTER && (state.quiet + 1) % REST_BREAK_EVERY === 0 && show.calm + 1 >= REST_BREAK_EVERY &&
  !props.isSpent && !isBusyWith(props) && isResting(state, props)

/** The little ones as last drawn; a state saved before they came has none. */
const crewOf = (shown: Shown): Crew => shown.crew ?? { mates: [], more: 0 }

/** Whether any agent still works, or one of its little ones is on the stage. */
const isCrewing = (props: PetProps, shown: Shown) => props.helpers.some(helper => helper.end === undefined) || crewOf(shown).mates.length > 0

const outfitOf = ({ theme }: PetProps) => (theme === undefined ? undefined : OUTFITS[theme])

/** The pet's place as its little ones see it: further from its corner when it wears an outfit. */
const crewHome = (end: number, props: PetProps) => (outfitOf(props) === undefined ? end : end - ELBOW)

/** Tells the drawing beside this one, by way of the mod, what is down now and what the pet has let go of on its way. */
function tell(surface: ClientSurface<Shown>, was: Show, show: Show, held?: Errand) {
  const at = held === undefined ? undefined : heldAt(held)
  const drop = held === undefined || at === undefined ? {} : { drop: { ...held, ...at } }

  if (show.down !== was.down || at !== undefined) {
    const brought: Brought = { id: Math.random(), things: show.down, ...drop }
    surface.post({ brought })
  }
}

export default function Pet(props: PetProps, surface: ClientSurface<Shown>) {
  latest = props

  const width = (surface.columns > 0 ? surface.columns : props.columns) / PIXEL_W
  const first: Shown = {
    pose: props.isWorking ? 'thinking' : 'wave',
    tick: 0,
    seenEnd: props.ended.count,
    seenDoing: props.doing.count,
    seenWon: props.won.count,
    quiet: 0,
    deck: [],
    break: -1,
    sincePoke: 0,
    pokesInRow: 0,
    pokes: 0,
    gaze: 0,
    seenStuck: props.stuck?.count ?? 0,
    seenSign: props.sign?.shown ?? 0,
    going: setOut(width),
    crew: { mates: [], more: 0 },
  }
  const state = surface.state ?? first

  if (surface.state === undefined) {
    pressed = undefined
    hand = undefined
    isPoked = false
    let isTick = false
    surface.setState(first)
    surface.every(FRAME_MS, () => {
      const last = surface.state ?? first

      if (latest === undefined) {
        return
      }

      const wide = (surface.columns > 0 ? surface.columns : latest.columns) / PIXEL_W
      const free = { beneath: surface.beneath ?? [], width: wide }
      const was = last.show ?? NOTHING
      let show = kept(was, latest.theme, isBusyWith(latest), free)

      // At rest it keeps still while you are in another window, and its own ticks stop; at work it goes on, as you may be watching.
      // Its little ones go on too while an agent works or one of them is still on the stage, on their own steps.
      if (!isAwake(latest, last, surface.isWindowFocused, hand !== undefined)) {
        if (show !== was) {
          surface.setState({ ...last, show })
          tell(surface, was, show)
        }

        return
      }

      // A scene has a tick every other frame; between them only its way goes on, if it is on one.
      isTick = !isTick
      const isClicked = isTick && isPoked
      isPoked = isPoked && !isClicked
      const isUnwatched = !(surface.isWindowFocused || latest.isWorking || hand !== undefined)
      const things = latest.theme === undefined ? undefined : THINGS[latest.theme]

      // Not at work, where there are none: a new count would have it drawn again for nothing.
      if (isTick && things !== undefined && !isBusyWith(latest)) {
        show = !isUnwatched && !isClicked && isBringTime(last, latest, show) ? planned(show, things, free) : show
        show = { ...show, calm: show.calm + 1 }
      }

      // With less motion they are simply there.
      if (surface.isMotionReduced && show.todo.length > 0) {
        show = { ...show, down: [...show.down, ...show.todo.filter(spot => !show.down.includes(spot))], todo: [] }
      }

      // In another window it sees one errand through, and starts no other.
      const due = show.todo[0]
      const isFetching = due !== undefined && (surface.isWindowFocused || due.thing === last.going.errand?.thing)
      const isOnTheWayBack = show.chosen.length > 0 && last.going.way !== undefined
      const next = isTick && !(isUnwatched && !isClicked && isResting(last, latest)) ? step(last, latest, isClicked, !surface.isWindowFocused, isFetching || isOnTheWayBack) : last

      // Called to something else, clicked or picked up, it lets go, and tries again after the next quiet while.
      if (due !== undefined && (next.pose !== 'idle' || hand !== undefined || last.going.air !== undefined)) {
        show = { ...show, todo: [] }
      }

      sinceHand += 1
      if (sinceHand > LET_GO) {
        pressed = undefined
        hand = undefined
      }

      const going = go(last.going, { pose: next.pose, props: latest, width: wide, beneath: free.beneath, isStill: surface.isMotionReduced, hand, errand: isFetching ? show.todo[0] : undefined })

      if (due !== undefined && going.errand?.since === DOWN_AT) {
        show = { ...show, down: [...show.down, due] }
      } else if (going.errand?.since === DONE_AT) {
        show = { ...show, todo: show.todo.slice(1) }
      }

      // Each tick the little ones take their seats again, as many as the text beside the pet leaves room for and spread over
      // it; they only give way when the text has been in the way for a while, and spread again when it has been clear for a while.
      const home = crewHome(going.end, latest)
      const room = isTick ? settled(last.room, clearOf(free.beneath, wide, false)) : last.room
      const crew = isTick && room !== undefined
        ? muster(crewOf(last), latest.helpers, { home, pet: going.x, seats: seatsFor(home, room.low), pitch: pitchFor(home, room.low), isStill: surface.isMotionReduced })
        : crewOf(last)

      if (isTick || isOnTheMove(going) || isOnTheMove(last.going) || show !== was) {
        surface.setState({ ...last, ...next, going, crew, room, show, steps: (last.steps ?? 0) + (isTick ? 1 : 0) })
      }

      const held = last.going.errand
      tell(surface, was, show, held !== undefined && held.since < DOWN_AT && going.errand?.thing !== held.thing ? held : undefined)

      // The sign has stood its full time: it counts as shown, and its window is saved as warned of.
      if (last.pose === 'limit' && next.pose !== 'limit' && last.tick + 1 >= (SHORT.get('limit') ?? 0)) {
        surface.post({ shown: last.seenSign ?? 0 })
      }
    })
    surface.onPointer(event => {
      const point = { x: (event.fine?.x ?? event.x + 0.5) / PIXEL_W, y: STAGE_H - (event.fine?.y ?? event.y + 0.5) / PIXEL_H }
      const going = (surface.state ?? first).going
      sinceHand = 0

      if (event.type === 'down' && isOnPet(going, point.x, point.y)) {
        pressed = point
      } else if (event.type === 'move' && pressed !== undefined && (hand !== undefined || Math.hypot(point.x - pressed.x, point.y - pressed.y) > DRAG)) {
        hand = point
      } else if (event.type === 'up') {
        // Let go without having moved the pet: it was a click.
        isPoked ||= pressed !== undefined && hand === undefined
        pressed = undefined
        hand = undefined
      }

      // The pet's eyes follow the pointer while the pointer is on the pet.
      gaze = event.type === 'leave' ? 0 : Math.max(-2, Math.min(2, Math.round((point.x - going.x - 16) / 8)))
    })
  }

  const { Box } = surface.elements
  // With no seat for them it carries up to two, as before; with seats each little one stands at its own.
  const seats = seatsFor(crewHome(state.going.end, props), state.room?.low ?? clearOf(surface.beneath ?? [], width, false))
  const riding = seats === 0 ? Math.min(2, props.helpers.filter(helper => helper.end === undefined).length) : 0
  const outfit = outfitOf(props)
  const crewDrawn = crewPixels(crewOf(state), state.steps ?? state.tick, surface.isMotionReduced, outfit)
  const things = props.theme === undefined ? undefined : THINGS[props.theme]
  const { errand } = state.going
  const at = errand === undefined ? undefined : heldAt(errand)
  const held = things === undefined || errand === undefined || at === undefined ? [] : drawnThing(things, errand, at.right, at.up, width, STAGE_H)
  // A theme's own line round everything keeps it clear of a light window; only the pet without an outfit has its pale colors made deeper.
  // What it carries has that line too, and keeps its colors when it is set down.
  const isDeepened = props.isLight && outfit === undefined
  const drawn = scene(state.going, { pose: state.pose, tick: surface.isMotionReduced ? 0 : state.tick, helpers: riding, gaze: state.gaze, steps: surface.isMotionReduced ? 0 : state.steps, level: props.level, sign: props.sign?.lines, outfit }, isDeepened ? crewDrawn : [...crewDrawn, ...held])
  const pixels = isDeepened ? [...held.flatMap(pixel => clip(pixel, width, STAGE_H)), ...onLight(drawn)] : drawn

  return (
    <Box width={width * PIXEL_W} height={STAGE_ROWS}>
      {pixels.map(pixel => (
        <Box
          position="absolute"
          {...placeOf(pixel)}
          backgroundColor={pixel.color}
        />
      ))}
    </Box>
  )
}
