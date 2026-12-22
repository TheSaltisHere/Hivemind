/** How the last turn ended: a count that moves with each one, and whether it ended well. */
export type Ended = { count: number; isGood: boolean }

/** The kinds of work he acts out. */
export type Work =
  | 'thinking' | 'planning' | 'reading' | 'searching' | 'typing' | 'debugging' | 'running' | 'testing' | 'installing'
  | 'building' | 'reviewing' | 'deploying' | 'querying' | 'browsing' | 'asking'
  // Work on models.
  | 'training' | 'evaluating' | 'sorting' | 'chatting' | 'studying' | 'delegating'

/** What he makes a show of: tests that passed, code that was pushed or committed. */
export type Win = 'trophy' | 'rocket' | 'commit'

/** The newest win of the main session: a count that moves with each one. */
export type Won = { count: number; win: Win; isComeback?: boolean } // `isComeback`: tests that had failed again and again

/** The newest tool call of the main session: a count that moves with each one. */
export type Doing = { count: number; work: Work; isOver: boolean }

export type PetProps = {
  isWorking: boolean
  ended: Ended
  doing: Doing
  won: Won
  helpers: number
  columns: number // of the stage he moves on
  isLight: boolean // the window behind him
}
