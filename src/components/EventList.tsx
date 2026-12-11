import { eventColor, involves, participantText, timeText, type CalEvent, type Person } from '../events'

type Props = { events: CalEvent[]; people: Person[]; myId: string | undefined; day: string; empty?: string }

export function EventList({ events, people, myId, day, empty = 'Keine Termine.' }: Props) {
  if (events.length === 0) return <p className="muted small">{empty}</p>
  return (
    <ul className="event-list">
      {events.map((e) => {
        const mine = involves(e, myId)
        return (
          <li key={e.id}>
            <a className={`event-row${mine ? '' : ' other'}`} href={`#/termin/${e.id}?tag=${day}`}>
              <span className="event-bar" style={{ background: eventColor(e, people, myId) }} aria-hidden="true" />
              <span className="event-time">{timeText(e)}</span>
              <span className="stack-2" style={{ flex: 1, minWidth: 0 }}>
                <span className="strong ellipsis">{e.title}</span>
                <span className="muted tiny ellipsis">
                  {participantText(e, people)}
                  {e.repeat !== 'none' ? ' · wiederholt sich' : ''}
                  {e.end_day ? ' · mehrtägig' : ''}
                  {mine ? '' : ' · ohne dich'}
                </span>
              </span>
            </a>
          </li>
        )
      })}
    </ul>
  )
}
