/** The rancher: who she is, how her face goes, and every word she says. `lead.json` holds all of it. */
import type { Face } from '@stage/creature/body.ts'
import type { FolkActionId } from '@stage/creature/types.ts'
import { completeLooks } from '@stage/looks/looks.ts'
import type { LooksInput } from '@stage/looks/looks.ts'

import raw from './lead.json' with { type: 'json' }

/** The bars over the choices of a month. */
export type MeterId = 'fatigue' | 'stress' | 'fullness' | 'spirits' | 'bond'
export type FaceId = keyof typeof raw.faces
export type LessonId = keyof typeof raw.lessons
/** `goodbye` is the whole first goodbye, and has its own lines. */
export type RemarkId = keyof typeof raw.remarks | 'goodbye'

export interface Line {
    face: FaceId
    act: FolkActionId
    /** At most two sentences, and at most two lines on a phone. NAME, OTHER, FOOD, MEET, WORD, and HABIT are filled in. */
    says: string
}
export interface Lesson extends Line {
    /** Its page in the book. */
    title: string
    /** The bars that this lesson explains. A new player sees them from here on. */
    bars?: MeterId[]
}
export interface Lead {
    name: string
    looks: LooksInput
    faces: Record<FaceId, Partial<Pick<Face, 'lidUpper' | 'lidLower' | 'smile' | 'browRaise' | 'browAngle'>>>
    gate: Line[]
    /** To a player who has a farm, and whom she has not met. */
    met: Line
    back: Line[]
    lessons: Record<LessonId, Lesson>
    /** Said once, and not a page of the book. */
    remarks: Record<keyof typeof raw.remarks, Line>
    goodbye: {
        sit: Line
        memories: Record<'won' | 'loves' | 'habit' | 'plain', Line>
        word: Line
        jar: Line
        title: Line
    }
}

// The test checks the acts, the faces, and the length of each line.
export const lead = raw as unknown as Lead
export const leadLooks = completeLooks(lead.looks)

export type Blanks = Partial<Record<'NAME' | 'OTHER' | 'FOOD' | 'MEET' | 'WORD' | 'HABIT', string>>

export function fill(says: string, blanks: Blanks): string {
    return says.replaceAll(/\b(?:NAME|OTHER|FOOD|MEET|WORD|HABIT)\b/gu, (blank) => blanks[blank as keyof Blanks] ?? '')
}
