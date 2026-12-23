/** The rancher's book: what she has explained, and one line for each life. */
import type { Content } from '@content/schema/index.ts'
import type { Session } from '@portal/index.ts'
import { lineageView } from '@portal/index.ts'

import { cast, nameOf, part } from './cast.ts'
import type { Guide } from './guide.ts'
import { fill, lead } from './lead.ts'
import { h } from './panel.ts'

export function bookPage(
    session: Session,
    _content: Content,
    guide: Guide,
    title: string,
    pick: (answer: 'back' | 'quiet') => void,
): Node[] {
    const { written, empty } = guide.pages()
    const name = nameOf(session.state.creature.origin.keyword)
    const { past } = lineageView(session)
    return [
        h(
            'div',
            { class: 'head' },
            h('h2', {}, title === '' ? 'Book' : title),
            h(
                'button',
                {
                    class: 'main',
                    onclick: () => {
                        pick('back')
                    },
                },
                'Back',
            ),
        ),
        h('p', { class: 'note' }, 'by Etta Thrupp, who asked the creatures'),
        ...written.map((id) =>
            h(
                'section',
                { class: 'page' },
                h('h3', {}, lead.lessons[id].title),
                h('p', {}, fill(lead.lessons[id].says, { NAME: name })),
            ),
        ),
        ...(empty > 0
            ? [
                  h(
                      'p',
                      { class: 'note block' },
                      `${String(empty)} ${empty === 1 ? 'page is' : 'pages are'} still empty. They fill when they matter.`,
                  ),
              ]
            : []),
        ...(past.length > 0
            ? [
                  h(
                      'section',
                      { class: 'block' },
                      h('h3', {}, 'Who taught us'),
                      ...past.map((life) =>
                          h(
                              'p',
                              {},
                              `${nameOf(life.keyword)}. ${String(life.months)} months${life.habit ? `, known ${part(cast.habits, life.habit.habit).known}` : ''}.`,
                          ),
                      ),
                  ),
              ]
            : []),
        h(
            'button',
            {
                class: 'wide block',
                onclick: () => {
                    pick('quiet')
                },
            },
            guide.quiet ? 'Ask Etta to explain things' : 'Ask Etta to stop explaining',
        ),
    ]
}
