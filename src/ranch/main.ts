/** The ranch client. It dispatches the portal's moves and shows the portal's views (ADR 0014, ADR 0016). */
import { loadContent } from '@content/validate.ts'

import { Panel } from './panel.ts'
import { Place } from './place.ts'

import './ranch.css'
import { restore } from './storage.ts'
import { Story } from './story.ts'

const canvas = document.querySelector<HTMLCanvasElement>('#place')
if (!canvas) {
    throw new Error('ranch.html has no #place')
}
const content = loadContent()
const panel = new Panel()
const place = new Place(canvas)
panel.onCover = (px) => {
    place.coveredPx = px
}
panel.onHurry = (on) => {
    place.rate = on ? 3 : 1
}
panel.onTap = () => {
    place.audio.unlock()
    place.audio.play('tap')
}
void new Story(content, place, panel, restore(content) ?? null).run()
place.stage.ready()
