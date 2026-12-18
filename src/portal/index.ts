/**
 * Public surface of the portal: the layer every client goes through.
 *
 * The session and its save, the canonical keyword, every move with the sim's
 * reason for refusing it, the views a screen needs, the text renderer that
 * prints all of them, and the curated scenes their goldens are read on. The
 * CLI's play mode and the web client import this file and nothing else under
 * `src/portal` (ADR 0014).
 */
export type { Session } from './session.ts'
export { dispatch, startSession, stateAt, undo } from './session.ts'

export type { Save, SaveRefusal } from './save.ts'
export { SAVE_VERSION, fromSave, parseSave, refused, saveSchema, toSave } from './save.ts'

export { KEYWORD_CANON_VERSION, canonicalKeyword } from './keyword.ts'

export type { Move } from './moves.ts'
export { moves, successions } from './moves.ts'

export type {
    BattleView,
    CalendarView,
    CoachView,
    KitView,
    KnownView,
    LedgerView,
    MeetDayView,
    MeetView,
    MeterView,
    MonthView,
    ProspectView,
    ResultView,
    RosterView,
    StatView,
    SuccessionView,
} from './views.ts'
export { calendarView, kitView, meetView, monthView, rosterView, successionView } from './views.ts'

export type { Scene } from './scenes.ts'
export { SCENES, SCENES_VERSION, SCENE_IDS, sceneById, sceneSession } from './scenes.ts'

export type { Fact, Leaf } from './text.ts'
export { allMoves, factLine, facts, leaves, renderMeet, renderText } from './text.ts'
