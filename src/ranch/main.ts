/** The ranch client. It dispatches the portal's moves and shows the portal's views (ADR 0014, ADR 0016). */
import { loadContent } from '@content/validate.ts'

import { followLinks, visited } from './link.ts'
import { Panel, h } from './panel.ts'
import { Place } from './place.ts'

import './ranch.css'
import { followOtherTabs, isQuiet, restore } from './storage.ts'
import { Story } from './story.ts'

const canvas = document.querySelector<HTMLCanvasElement>('#place')
if (!canvas) {
    throw new Error('ranch.html has no #place')
}
const content = loadContent()
const panel = new Panel()

/** The one thing the page cannot do without. */
function open(on: HTMLCanvasElement): Place {
    try {
        return new Place(on)
    } catch (error) {
        void panel.ask(() => [
            h('h2', { class: 'title' }, 'The ranch needs WebGL 2.'),
            h('p', { class: 'said' }, 'This browser does not have it, or has turned it off. Another browser may.'),
        ])
        throw error
    }
}

const place = open(canvas)
panel.onCover = (px) => {
    place.coveredPx = px
}
panel.onHurry = (on) => {
    place.rate = on ? 3 : 1
}
panel.onSkim = (on) => {
    place.skim = on
}
panel.onTap = () => {
    place.audio.unlock()
    place.audio.play('tap')
}
place.audio.muted = isQuiet()
followOtherTabs()
followLinks()
void new Story(content, place, panel, restore(content), visited(content)).run()
place.stage.ready()
