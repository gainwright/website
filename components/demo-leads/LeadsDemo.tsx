"use client";
// The leads board demo: a kanban board for a made-up fit-out firm, with meeting notes that arrive on a
// timer the way they would from Granola after each call, and move leads as they land. It all runs in
// the visitor's browser and is kept in localStorage, so each visitor has a board of their own.
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  NOTES,
  STAFF,
  STAGES,
  type Lead,
  type MeetingNote,
  type Owner,
  type Stage,
} from "@/lib/demo-leads/data";
import {
  addLead,
  ago,
  applyNote,
  editLead,
  groupDigits,
  money,
  moveLead,
  noteById,
  parseBoard,
  pendingNote,
  seedBoard,
  stageLabel,
  totals,
  type Board,
} from "@/lib/demo-leads/engine";
import s from "./leads-demo.module.css";
import { DEMO_SITE, SITE } from "@/lib/demos";

// Won and lost share the last lane, so the whole board fits on a laptop screen.
const LANES: Stage[][] = [
  ["new"],
  ["discovery"],
  ["survey"],
  ["proposal"],
  ["won", "lost"],
];
const KEY = "gw-demo-leads-v1";
const FIRST_CALL_MS = 4000;
const BETWEEN_CALLS_MS = 16000;
const WRITE_UP_MS = 3000;

export default function LeadsDemo() {
  const [board, setBoard] = useState<Board | null>(null);
  const boardRef = useRef<Board | null>(null);
  const [now, setNow] = useState(0);
  const [incoming, setIncoming] = useState<MeetingNote | null>(null);
  const [paused, setPaused] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<Stage | null>(null);
  const waitTimer = useRef<number | undefined>(undefined);
  const writeTimer = useRef<number | undefined>(undefined);
  const flashTimer = useRef<number | undefined>(undefined);
  const scroller = useRef<HTMLDivElement>(null);
  const rects = useRef<Map<string, DOMRect> | null>(null);

  const commit = useCallback((b: Board) => {
    // Where every card is now, so the next render can slide each one to its new place.
    const m = new Map<string, DOMRect>();
    scroller.current
      ?.querySelectorAll<HTMLElement>("[data-lead]")
      .forEach((el) => m.set(el.dataset.lead!, el.getBoundingClientRect()));
    rects.current = m;
    boardRef.current = b;
    setBoard(b);
    try {
      localStorage.setItem(KEY, JSON.stringify(b));
    } catch {}
  }, []);

  useEffect(() => {
    let b: Board | null = null;
    try {
      b = parseBoard(localStorage.getItem(KEY));
    } catch {}
    b ??= seedBoard(Date.now());
    boardRef.current = b;
    setBoard(b);
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 20000);
    return () => window.clearInterval(t);
  }, []);

  const showOnBoard = useCallback((id: string) => {
    window.clearTimeout(flashTimer.current);
    setFlash(id);
    flashTimer.current = window.setTimeout(() => setFlash(null), 2600);
  }, []);

  const arrive = useCallback(
    (writeUp: number) => {
      const b = boardRef.current;
      const note = b && pendingNote(b);
      if (!note) return;
      window.clearTimeout(waitTimer.current);
      window.clearTimeout(writeTimer.current);
      setIncoming(note);
      writeTimer.current = window.setTimeout(() => {
        const t = Date.now();
        commit(applyNote(boardRef.current!, note, t));
        setNow(t);
        setIncoming(null);
        showOnBoard(note.change.lead);
      }, writeUp);
    },
    [commit, showOnBoard],
  );

  const nextIndex = board?.nextNote;
  useEffect(() => {
    if (
      nextIndex === undefined ||
      paused ||
      incoming ||
      nextIndex >= NOTES.length
    )
      return;
    waitTimer.current = window.setTimeout(
      () => arrive(WRITE_UP_MS),
      nextIndex === 0 ? FIRST_CALL_MS : BETWEEN_CALLS_MS,
    );
    return () => window.clearTimeout(waitTimer.current);
  }, [nextIndex, paused, incoming, arrive]);

  useEffect(
    () => () => {
      window.clearTimeout(writeTimer.current);
      window.clearTimeout(flashTimer.current);
    },
    [],
  );

  // Slide each card from where it was to where it is now.
  useLayoutEffect(() => {
    const before = rects.current;
    rects.current = null;
    if (!before || !scroller.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    scroller.current
      .querySelectorAll<HTMLElement>("[data-lead]")
      .forEach((el) => {
        const was = before.get(el.dataset.lead!);
        const is = el.getBoundingClientRect();
        if (!was) {
          el.animate(
            [
              { opacity: 0, transform: "scale(.94)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" },
          );
          return;
        }
        const dx = was.left - is.left;
        const dy = was.top - is.top;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
        el.animate(
          [{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }],
          { duration: 650, easing: "cubic-bezier(.2,.8,.2,1)" },
        );
      });
  }, [board]);

  // Bring a lead that a call just changed into view, sideways only, so the page itself does not jump.
  useEffect(() => {
    if (!flash || !scroller.current) return;
    const el = scroller.current.querySelector<HTMLElement>(
      `[data-lead="${CSS.escape(flash)}"]`,
    );
    if (!el) return;
    const box = scroller.current.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (r.left < box.left || r.right > box.right) {
      scroller.current.scrollBy({
        left: r.left - box.left - (box.width - r.width) / 2,
        behavior: "smooth",
      });
    }
  }, [flash]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(null);
        setAdding(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const reset = () => {
    window.clearTimeout(waitTimer.current);
    window.clearTimeout(writeTimer.current);
    setIncoming(null);
    setOpen(null);
    setAdding(false);
    setPaused(false);
    const t = Date.now();
    setNow(t);
    commit(seedBoard(t));
  };

  if (!board) return <div className={s.loading}>Loading the board…</div>;

  const tot = totals(board);
  const lead = open ? board.leads.find((l) => l.id === open) : undefined;
  const done = board.nextNote >= NOTES.length;
  // On a narrow screen the notes sit below the board, so the latest one is also shown over it briefly.
  const latest = board.feed[0] && noteById(board.feed[0].note);
  const toast =
    latest && flash === latest.change.lead && now - board.feed[0].at < 4000
      ? `${latest.title}: ${board.feed[0].effects[0] ?? "notes added"}`
      : null;

  return (
    <div className={s.app}>
      <div className={s.strip}>
        <span>
          <b>A Gainwright demo.</b> Kestrel Row is a made-up office fit-out
          firm. The calls are made up too, and come in on a timer the way notes
          would arrive from Granola. Your board stays in this browser.
        </span>
        <span className={s.stripLinks}>
          <a href={DEMO_SITE}>All demos</a>
          <a href={SITE}>Back to gainwright.ai</a>
          <a href={`${SITE}/book`}>Book a call</a>
        </span>
      </div>

      <header className={s.top}>
        <div className={s.brand}>
          <span className={s.logo} aria-hidden>
            KR
          </span>
          <span>
            <b>Kestrel Row</b>
            <span className={s.sub}>Leads</span>
          </span>
        </div>
        <dl className={s.stats}>
          <div>
            <dt>Open pipeline</dt>
            <dd>
              {money(tot.pipeline)}{" "}
              <small>{plural(tot.openCount, "lead")}</small>
            </dd>
          </div>
          <div>
            <dt>Won</dt>
            <dd>
              {money(tot.won)} <small>{plural(tot.wonCount, "job")}</small>
            </dd>
          </div>
          <div>
            <dt>Calls written up</dt>
            <dd>
              {board.feed.length} <small>today</small>
            </dd>
          </div>
        </dl>
        <div className={s.actions}>
          <button
            type="button"
            className={s.btn}
            onClick={() => setAdding(true)}
          >
            + Add lead
          </button>
          <button type="button" className={s.btnGhost} onClick={reset}>
            Reset
          </button>
        </div>
      </header>

      <div className={s.body}>
        <div className={s.board} ref={scroller}>
          {LANES.map((lane) => (
            <div key={lane.join()} className={s.lane}>
              {lane.map((id) => {
                const st = STAGES.find((x) => x.id === id)!;
                const leads = board.leads
                  .filter((l) => l.stage === st.id)
                  .sort((a, b) => b.touched - a.touched);
                return (
                  <section
                    key={st.id}
                    className={`${s.col} ${st.id === "lost" ? s.colLost : ""} ${st.id === "won" ? s.colWon : ""} ${dragOver === st.id ? s.colOver : ""}`}
                    aria-label={st.label}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(st.id);
                    }}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node))
                        setDragOver(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOver(null);
                      const id = e.dataTransfer.getData("text/plain");
                      if (id) {
                        const t = Date.now();
                        commit(moveLead(boardRef.current!, id, st.id, t));
                        setNow(t);
                      }
                    }}
                  >
                    <h2 className={s.colHead}>
                      <span>{st.label}</span>
                      <span className={s.colMeta}>
                        {tot.stage[st.id].count} ·{" "}
                        {money(tot.stage[st.id].value)}
                      </span>
                    </h2>
                    <div className={s.cards}>
                      {leads.map((l) => (
                        <Card
                          key={l.id}
                          lead={l}
                          now={now}
                          flash={flash === l.id}
                          onOpen={() => setOpen(l.id)}
                        />
                      ))}
                      {leads.length === 0 && (
                        <p className={s.empty}>Drop a lead here</p>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          ))}
        </div>

        <aside className={s.feed} aria-label="Meeting notes">
          <div className={s.feedHead}>
            <h2>
              Meeting notes <span className={s.via}>via Granola</span>
            </h2>
            <div className={s.feedCtl}>
              {!done && (
                <button
                  type="button"
                  className={s.link}
                  onClick={() => setPaused((p) => !p)}
                >
                  {paused ? "Resume" : "Pause"}
                </button>
              )}
              {!done && !incoming && (
                <button
                  type="button"
                  className={s.btnSmall}
                  onClick={() => arrive(1400)}
                >
                  Next call now
                </button>
              )}
            </div>
          </div>
          <p className={s.feedIntro}>
            After each sales call the notes land here, and the board updates
            itself: new leads, stages, values and next steps.
          </p>
          {incoming && (
            <div className={s.incoming} role="status">
              <span className={s.pulse} aria-hidden />
              <div>
                <b>Writing up a call</b>
                <span>
                  {incoming.attendees.join(", ")} · {incoming.minutes} min
                </span>
                <span className={s.bar} aria-hidden>
                  <i />
                </span>
              </div>
            </div>
          )}
          {!incoming && !done && board.feed.length === 0 && (
            <p className={s.waiting}>
              {paused
                ? "Paused. Resume to let the next call come in."
                : "The first call of the day is finishing…"}
            </p>
          )}
          {board.feed.map((f) => {
            const n = noteById(f.note);
            if (!n) return null;
            return (
              <NoteCard
                key={f.note}
                note={n}
                at={f.at}
                now={now}
                effects={f.effects}
                onOpen={() => setOpen(n.change.lead)}
              />
            );
          })}
          {done && (
            <div className={s.done}>
              <p>That is every call for today.</p>
              <button type="button" className={s.btnSmall} onClick={reset}>
                Start the day again
              </button>
            </div>
          )}
        </aside>
      </div>

      {toast && flash && (
        <div className={s.toast} role="status">
          <span className={s.granola}>Granola</span> {toast}
        </div>
      )}
      {lead && (
        <Drawer
          lead={lead}
          now={now}
          onClose={() => setOpen(null)}
          onMove={(st) => {
            const t = Date.now();
            commit(moveLead(boardRef.current!, lead.id, st, t));
            setNow(t);
          }}
          onSave={(patch) => {
            const t = Date.now();
            commit(editLead(boardRef.current!, lead.id, patch, t));
            setNow(t);
          }}
        />
      )}
      {adding && (
        <AddLead
          onClose={() => setAdding(false)}
          onAdd={(input) => {
            const t = Date.now();
            const b = addLead(boardRef.current!, input, t);
            commit(b);
            setNow(t);
            setAdding(false);
            showOnBoard(b.leads[b.leads.length - 1].id);
          }}
        />
      )}
    </div>
  );
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

function Card({
  lead,
  now,
  flash,
  onOpen,
}: {
  lead: Lead;
  now: number;
  flash: boolean;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      data-lead={lead.id}
      className={`${s.card} ${flash ? s.flash : ""}`}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", lead.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onClick={onOpen}
    >
      <span className={s.cardTop}>
        <b>{lead.company}</b>
        <span className={s.value}>{money(lead.value)}</span>
      </span>
      <span className={s.contact}>{lead.contact}</span>
      {lead.next && lead.stage !== "lost" && (
        <span className={s.next}>→ {lead.next}</span>
      )}
      <span className={s.cardFoot}>
        <span className={s.owner} title={STAFF[lead.owner]}>
          {lead.owner}
        </span>
        <span
          className={`${s.tag} ${lead.source === "Granola" ? s.tagGranola : ""}`}
        >
          {lead.source === "Granola" ? "From a call" : lead.source}
        </span>
        <span className={s.ago}>{ago(lead.touched, now)}</span>
      </span>
    </button>
  );
}

function NoteCard({
  note,
  at,
  now,
  effects,
  onOpen,
}: {
  note: MeetingNote;
  at: number;
  now: number;
  effects: string[];
  onOpen: () => void;
}) {
  return (
    <article className={s.note}>
      <header>
        <span className={s.granola}>Granola</span>
        <span className={s.noteMeta}>
          {note.minutes} min · {ago(at, now)}
        </span>
      </header>
      <h3>{note.title}</h3>
      <p className={s.attendees}>{note.attendees.join(", ")}</p>
      <ul className={s.summary}>
        {note.summary.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      <p className={s.label}>Actions</p>
      <ul className={s.todo}>
        {note.actions.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      {effects.length > 0 && (
        <button type="button" className={s.effects} onClick={onOpen}>
          <span className={s.label}>On the board</span>
          {effects.map((x) => (
            <span key={x}>{x}</span>
          ))}
          <span className={s.openLead}>Open lead →</span>
        </button>
      )}
    </article>
  );
}

function Drawer({
  lead,
  now,
  onClose,
  onMove,
  onSave,
}: {
  lead: Lead;
  now: number;
  onClose: () => void;
  onMove: (s: Stage) => void;
  onSave: (p: { value?: number; next?: string }) => void;
}) {
  const [value, setValue] = useState(groupDigits(String(lead.value)));
  const [next, setNext] = useState(lead.next);
  const [openNote, setOpenNote] = useState<string | null>(null);
  // A call can change the lead while it is open; show what it now says.
  useEffect(() => {
    setValue(groupDigits(String(lead.value)));
    setNext(lead.next);
  }, [lead.value, lead.next]);

  const n = Number(value.replace(/[£,\s]/g, ""));
  const dirty =
    (Number.isFinite(n) && n !== lead.value) || next.trim() !== lead.next;
  return (
    <div className={s.scrim} onClick={onClose}>
      <aside
        className={s.drawer}
        role="dialog"
        aria-modal="true"
        aria-label={lead.company}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className={s.close}
          onClick={onClose}
          aria-label="Close"
        >
          ×
        </button>
        <p className={s.label}>{stageLabel(lead.stage)}</p>
        <h2 className={s.drawerTitle}>{lead.company}</h2>
        <p className={s.drawerSub}>
          {lead.contact}
          {lead.role ? `, ${lead.role}` : ""} · Owner {STAFF[lead.owner]} ·{" "}
          {lead.source === "Granola" ? "Came in from a call" : lead.source}
        </p>

        <p className={s.label}>Stage</p>
        <div className={s.stages}>
          {STAGES.map((st) => (
            <button
              key={st.id}
              type="button"
              aria-pressed={lead.stage === st.id}
              onClick={() => onMove(st.id)}
            >
              {st.label}
            </button>
          ))}
        </div>

        <form
          className={s.fields}
          onSubmit={(e) => {
            e.preventDefault();
            if (!dirty) return;
            onSave({
              value: Number.isFinite(n) && n >= 0 ? Math.round(n) : undefined,
              next: next.trim(),
            });
          }}
        >
          <label>
            <span className={s.label}>Value (£)</span>
            <input
              inputMode="numeric"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onBlur={() => setValue(groupDigits(value))}
            />
          </label>
          <label>
            <span className={s.label}>Next step</span>
            <input
              value={next}
              onChange={(e) => setNext(e.target.value)}
              maxLength={80}
            />
          </label>
          <button type="submit" className={s.btn} disabled={!dirty}>
            Save
          </button>
        </form>

        <p className={s.label}>History</p>
        <ol className={s.history}>
          {[...lead.history].reverse().map((h, i) => {
            const note = h.note ? noteById(h.note) : undefined;
            return (
              <li key={`${h.at}-${i}`}>
                <span className={s.ago}>{ago(h.at, now)}</span>
                {note ? (
                  <>
                    <button
                      type="button"
                      className={s.histNote}
                      onClick={() =>
                        setOpenNote(openNote === note.id ? null : note.id)
                      }
                    >
                      <span className={s.granola}>Granola</span> {h.text}
                    </button>
                    {openNote === note.id && (
                      <div className={s.histBody}>
                        <ul className={s.summary}>
                          {note.summary.map((x) => (
                            <li key={x}>{x}</li>
                          ))}
                        </ul>
                        <ul className={s.todo}>
                          {note.actions.map((x) => (
                            <li key={x}>{x}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                ) : (
                  <span>{h.text}</span>
                )}
              </li>
            );
          })}
        </ol>
      </aside>
    </div>
  );
}

function AddLead({
  onClose,
  onAdd,
}: {
  onClose: () => void;
  onAdd: (l: Parameters<typeof addLead>[1]) => void;
}) {
  const [company, setCompany] = useState("");
  const [contact, setContact] = useState("");
  const [value, setValue] = useState("");
  const [owner, setOwner] = useState<Owner>("TH");
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => first.current?.focus(), []);
  const n = Number(value.replace(/[£,\s]/g, "")) || 0;
  return (
    <div className={s.scrim} onClick={onClose}>
      <form
        className={s.modal}
        role="dialog"
        aria-modal="true"
        aria-label="Add a lead"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (!company.trim()) return;
          onAdd({
            company: company.trim(),
            contact: contact.trim() || "Not known yet",
            value: Math.max(0, Math.round(n)),
            stage: "new",
            owner,
            source: "Phone",
          });
        }}
      >
        <h2 className={s.drawerTitle}>Add a lead</h2>
        <label>
          <span className={s.label}>Company</span>
          <input
            ref={first}
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            maxLength={60}
            required
          />
        </label>
        <label>
          <span className={s.label}>Contact</span>
          <input
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            maxLength={60}
          />
        </label>
        <label>
          <span className={s.label}>Rough value (£)</span>
          <input
            inputMode="numeric"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onBlur={() => setValue(groupDigits(value))}
            placeholder="20,000"
          />
        </label>
        <label>
          <span className={s.label}>Owner</span>
          <select
            value={owner}
            onChange={(e) => setOwner(e.target.value as Owner)}
          >
            {(Object.keys(STAFF) as Owner[]).map((k) => (
              <option key={k} value={k}>
                {STAFF[k]}
              </option>
            ))}
          </select>
        </label>
        <div className={s.modalBtns}>
          <button type="button" className={s.btnGhost} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={s.btn}>
            Add to New enquiry
          </button>
        </div>
      </form>
    </div>
  );
}
