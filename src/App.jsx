import React, { useMemo, useState } from "react";

// ------------------------------------------------------------
// Studyladder Reading Log – Vite + React + Tailwind demo
// Features:
// - Week strip navigation
// - Daily cards with + Log reading
// - Pre-step: choose role (Student or Parent)
// - Parent verification: Year-of-birth (single demo value)
// - 5-step logging: day → book → amount → feeling → finished (+rating)
// - Book step: Continue Reading, Pick Existing, Add New (title/author/difficulty)
// - Parent-only extras: quick comments + sticker
// ------------------------------------------------------------

// Helpers
const startOfWeek = (d) => {
  const dt = new Date(d);
  const day = dt.getDay(); // 0 Sun … 6 Sat
  const diff = (day === 0 ? -6 : 1) - day; // start Monday
  dt.setDate(dt.getDate() + diff);
  dt.setHours(0, 0, 0, 0);
  return dt;
};

const addDays = (d, n) => {
  const dt = new Date(d);
  dt.setDate(dt.getDate() + n);
  return dt;
};

const fmtDayShort = (d) => d.toLocaleDateString(undefined, { weekday: "short" });
const fmtDayNum = (d) => d.getDate();
const fmtIso = (d) => d.toISOString().slice(0, 10);

const EMOJI = ["😔", "😐", "🙂", "😊", "😃"];

// Mock books
const BOOKS = [
  { id: "b1", title: "Cat in the Hat", author: "Dr Seuss", level: "Easy", cover: "📕" },
  { id: "b2", title: "Flat Stanley", author: "Jeff Brown", level: "Medium", cover: "📘" },
  { id: "b3", title: "Harry Potter", author: "J.K. Rowling", level: "Hard", cover: "📙" },
];

// Parent quick comments & stickers
const PARENT_COMMENTS = [
  "Read perfectly!",
  "Read very well!",
  "Nice focus today",
  "Loved reading today",
  "Had fun reading",
  "Really progressing",
];
const STICKERS = ["🐝", "⭐", "👍", "🎉", "📚", "🌈"];

// Components
const Chip = ({ children, className = "" }) => (
  <span className={`inline-flex items-center rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 ${className}`}>
    {children}
  </span>
);

const Modal = ({ open, onClose, children, width = "max-w-xl" }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <div className={`relative mx-4 w-full ${width} rounded-2xl bg-white p-5 shadow-xl animate-in`}>
        {children}
      </div>
    </div>
  );
};

const Stars = ({ value, onChange }) => (
  <div className="flex gap-1 text-2xl">
    {[1, 2, 3, 4, 5].map((n) => (
      <button key={n} onClick={() => onChange(n)} className="transition-transform hover:scale-110" aria-label={`${n} star`}>
        {n <= value ? "★" : "☆"}
      </button>
    ))}
  </div>
);

// Utility to find the last unfinished book from logs
function getLastUnfinishedBook(logs) {
  const dates = Object.keys(logs).sort(); // chronological
  for (let i = dates.length - 1; i >= 0; i--) {
    const dayLogs = logs[dates[i]] || [];
    for (let j = dayLogs.length - 1; j >= 0; j--) {
      const l = dayLogs[j];
      if (!l.finished && l.bookId) {
        return l.bookId;
      }
    }
  }
  return null;
}

export default function App() {
  // Week navigation
  const [anchorDate, setAnchorDate] = useState(new Date());
  const weekStart = useMemo(() => startOfWeek(anchorDate), [anchorDate]);
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);

  // Logs state: { [isoDate]: [ {bookId, amount, unit, feelingIdx, finished, rating, parent, teacher, role, parentComments?, parentSticker?, bookTitle?, bookAuthor?, bookLevel?} ] }
  const [logs, setLogs] = useState({});

  // Modal & flow state
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0); // 0 = role, -1 = parent verify, 1..5 = steps
  const [role, setRole] = useState("student");
  const [parentVerified, setParentVerified] = useState(false);
  const [pin, setPin] = useState("");

  // Single demo value for parent year of birth
  const demoBirthYear = "1980";

  const [newBookMode, setNewBookMode] = useState(false);
  const [draft, setDraft] = useState({
    date: fmtIso(new Date()),
    bookId: null,
    bookTitle: "",
    bookAuthor: "",
    bookLevel: "",
    unit: "minutes",
    amount: 10,
    feelingIdx: 2,
    finished: false,
    rating: 0,
    parentComments: [],
    parentSticker: "",
  });

  const resetDraft = (dateIso) => {
    setDraft({
      date: dateIso ?? fmtIso(new Date()),
      bookId: null,
      bookTitle: "",
      bookAuthor: "",
      bookLevel: "",
      unit: "minutes",
      amount: 10,
      feelingIdx: 2,
      finished: false,
      rating: 0,
      parentComments: [],
      parentSticker: "",
    });
    setStep(0);
    setRole("student");
    setParentVerified(false);
    setPin("");
    setNewBookMode(false);
  };

  const beginLogForDate = (d) => {
    const iso = fmtIso(d);
    resetDraft(iso);
    setOpen(true);
  };

  const addLog = () => {
    const iso = draft.date;
    const entry = { ...draft, parent: role === "parent", teacher: false, role, parentVerified };
    setLogs((prev) => ({ ...prev, [iso]: [...(prev[iso] || []), entry] }));
    setOpen(false);
  };

  const markTeacher = (iso, idx) =>
    setLogs((prev) => ({ ...prev, [iso]: prev[iso].map((l, i) => (i === idx ? { ...l, teacher: true } : l)) }));

  const weekStats = useMemo(() => {
    let total = 0;
    let moodSum = 0;
    let moodCount = 0;
    let finished = 0;
    for (const d of weekDays) {
      const iso = fmtIso(d);
      (logs[iso] || []).forEach((l) => {
        total += Number(l.amount || 0);
        moodSum += l.feelingIdx + 1;
        moodCount += 1;
        if (l.finished) finished += 1;
      });
    }
    const avgMood = moodCount ? Math.round(moodSum / moodCount) : null;
    return { total, avgMood, finished };
  }, [logs, weekDays]);

  const goalMinutes = 60;
  const progress = Math.min(100, Math.round((weekStats.total / goalMinutes) * 100));

  // Last unfinished book id for Continue Reading
  const lastUnfinishedId = getLastUnfinishedBook(logs);
  const lastUnfinished = BOOKS.find((b) => b.id === lastUnfinishedId) || null;

  return (
    <div className="min-h-screen w-full bg-indigo-50/40 p-4 text-slate-800">
      <div className="mx-auto max-w-5xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="text-3xl font-extrabold tracking-tight">Reading Log Book</div>
          <div className="flex items-center gap-2 text-sm">
            <Chip>💥 Streak: 3 days</Chip>
            <Chip>🪙 496,886</Chip>
          </div>
        </div>

        {/* Week strip */}
        <div className="mb-4 flex items-center gap-2">
          <button className="rounded-xl bg-white px-3 py-2 shadow hover:bg-slate-50" onClick={() => setAnchorDate(addDays(weekStart, -7))} aria-label="Previous week">◀</button>
          <div className="flex w-full justify-between rounded-2xl bg-white p-2 shadow">
            {weekDays.map((d) => {
              const iso = fmtIso(d);
              const isToday = fmtIso(new Date()) === iso;
              return (
                <div key={iso} className={`flex w-full flex-col items-center rounded-xl px-1 py-1 ${isToday ? "bg-indigo-50" : ""}`}>
                  <div className="text-[11px] text-slate-500">{fmtDayShort(d)}</div>
                  <div className={`mt-0.5 flex h-8 w-8 items-center justify-center rounded-full text-sm ${isToday ? "bg-indigo-600 text-white" : "bg-slate-100"}`}>{fmtDayNum(d)}</div>
                </div>
              );
            })}
          </div>
          <button className="rounded-xl bg-white px-3 py-2 shadow hover:bg-slate-50" onClick={() => setAnchorDate(addDays(weekStart, 7))} aria-label="Next week">▶</button>
        </div>

        {/* Summary cards */}
        <div className="mb-6 grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl bg-white p-4 shadow">
            <div className="text-sm text-slate-500">Minutes this week</div>
            <div className="mt-1 text-3xl font-bold">{weekStats.total}</div>
            <div className="mt-3 h-2 w-full rounded-full bg-slate-100">
              <div className="h-2 rounded-full bg-indigo-500" style={{ width: `${progress}%` }} />
            </div>
            <div className="mt-1 text-xs text-slate-500">Goal: {goalMinutes} min</div>
          </div>
          <div className="rounded-2xl bg-white p-4 shadow">
            <div className="text-sm text-slate-500">Average feeling</div>
            <div className="mt-1 text-2xl">{weekStats.avgMood ? EMOJI[weekStats.avgMood - 1] : "—"}</div>
            <div className="mt-2 text-xs text-slate-500">Based on {weekStats.avgMood ? "this week's logs" : "no logs yet"}</div>
          </div>
          <div className="rounded-2xl bg-white p-4 shadow">
            <div className="text-sm text-slate-500">Finished books</div>
            <div className="mt-1 text-3xl font-bold">{weekStats.finished}</div>
            <div className="mt-2 flex gap-2"><Chip>🐝 Teacher sticker</Chip><Chip>👍 Parent signed</Chip></div>
          </div>
        </div>

        {/* Daily cards */}
        <div className="grid gap-3">
          {weekDays.map((d) => {
            const iso = fmtIso(d);
            const dayLogs = logs[iso] || [];
            return (
              <div key={iso} className="flex flex-col justify-between gap-3 rounded-2xl bg-white p-4 shadow md:flex-row md:items-center">
                <div className="min-w-[110px]">
                  <div className="text-sm text-slate-500">{d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}</div>
                </div>
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  {dayLogs.length === 0 && (<div className="text-slate-400">No log yet. Tap + to add.</div>)}
                  {dayLogs.map((l, idx) => {
                    const book = BOOKS.find((b) => b.id === l.bookId) || { title: l.bookTitle || "Book", cover: "📗" };
                    return (
                      <div key={idx} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                        <span className="text-lg">{book.cover}</span>
                        <span className="text-sm font-medium">{book.title}</span>
                        <Chip>{l.amount} {l.unit}</Chip>
                        <span className="text-lg" title="Feeling">{EMOJI[l.feelingIdx]}</span>
                        {l.finished && <Chip>⭐ {l.rating}</Chip>}
                        {l.role === 'parent' && <Chip className="bg-emerald-50 text-emerald-700">Parent ✓</Chip>}
                        {l.parentSticker && <span className="text-lg" title="Sticker">{l.parentSticker}</span>}
                        <button className={`rounded-full px-2 py-1 text-xs ${l.teacher ? "bg-sky-100 text-sky-700" : "bg-slate-100 text-slate-600"}`} onClick={() => markTeacher(iso, idx)}>
                          {l.teacher ? "Teacher ✓" : "Teacher"}
                        </button>
                      </div>
                    );
                  })}
                </div>
                <div>
                  <button onClick={() => beginLogForDate(d)} className="rounded-2xl bg-indigo-600 px-4 py-2 font-semibold text-white shadow hover:bg-indigo-700">
                    + Log reading
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Log stepper modal */}
      <Modal open={open} onClose={() => setOpen(false)} width="max-w-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="text-2xl font-extrabold">Log Reading</div>
          <button className="rounded-xl bg-slate-100 px-3 py-1 text-sm" onClick={() => setOpen(false)}>Close</button>
        </div>

        {/* Stepper dots (role + 5 steps) */}
        <div className="mb-5 flex items-center justify-center gap-2">
          {[-1,0,1,2,3,4,5].map((s) => (
            <div key={s} className={`h-2 w-8 rounded-full ${step >= s ? "bg-indigo-500" : "bg-slate-200"}`} />
          ))}
        </div>

        {/* Step 0: Choose role */}
        {step === 0 && (
          <div className="space-y-4">
            <div className="text-slate-600">Who is logging?</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <button onClick={() => { setRole('student'); setStep(1); }} className="rounded-2xl bg-sky-600 px-4 py-6 text-white shadow hover:bg-sky-700">Log myself (Student)</button>
              <button onClick={() => { setRole('parent'); setStep(parentVerified ? 1 : -1); }} className="rounded-2xl bg-emerald-600 px-4 py-6 text-white shadow hover:bg-emerald-700">Log as Parent</button>
            </div>
          </div>
        )}

        {/* Step -1: Parent verification */}
        {step === -1 && (
          <div className="space-y-4">
            <div className="text-slate-700 font-semibold">Verify you're a parent</div>
            <div className="text-sm text-slate-500">Enter your year of birth (demo: {demoBirthYear})</div>
            <input inputMode="numeric" maxLength={4} value={pin} onChange={(e)=>setPin(e.target.value.slice(0,4))} className="w-28 rounded-xl border px-3 py-2 tracking-widest" />
            <button disabled={pin!==demoBirthYear} onClick={()=>{ setParentVerified(true); setStep(1); }} className={`rounded-xl px-4 py-2 font-semibold ${pin===demoBirthYear? 'bg-emerald-600 text-white':'bg-slate-300 text-slate-600'}`}>Verify</button>
            <button onClick={()=>{ setRole('student'); setStep(1); }} className="text-sm text-slate-500 underline">Switch to student</button>
          </div>
        )}

        {/* Step 1: Select day */}
        {step === 1 && (
          <div>
            <div className="text-sm text-slate-600">Select day</div>
            <div className="mt-2 flex gap-2">
              {Array.from({ length: 7 }).map((_, i) => {
                const d = addDays(weekStart, i);
                const iso = fmtIso(d);
                const active = draft.date === iso;
                return (
                  <button key={iso} onClick={() => setDraft({ ...draft, date: iso })} className={`flex flex-col items-center rounded-xl border px-3 py-2 ${active ? "border-indigo-500 bg-indigo-50" : "border-slate-200 bg-white"}`}>
                    <span className="text-[10px] text-slate-500">{fmtDayShort(d)}</span>
                    <span className="text-base font-semibold">{fmtDayNum(d)}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-5 flex justify-end">
              <button onClick={() => setStep(2)} className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white">Next</button>
            </div>
          </div>
        )}

        {/* Step 2: Choose / continue / new book */}
        {step === 2 && (
          <div>
            <div className="mb-2 text-sm text-slate-600">Choose a book</div>

            {/* Continue Reading shortcut */}
            <div className="mb-3">
              <button
                disabled={!lastUnfinished}
                onClick={() => { if (lastUnfinished) { setDraft({ ...draft, bookId: lastUnfinished.id }); setStep(3);} }}
                className={`w-full rounded-xl px-4 py-3 text-left font-semibold shadow ${lastUnfinished ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-400"}`}
              >
                {lastUnfinished ? `▶ Continue reading: ${lastUnfinished.title}` : "No unfinished book yet"}
              </button>
            </div>

            {/* Existing or New */}
            {!newBookMode && (
              <>
                <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
                  {BOOKS.map((b) => (
                    <button key={b.id} onClick={() => setDraft({ ...draft, bookId: b.id })} className={`flex items-center gap-2 rounded-xl border p-3 text-left ${draft.bookId === b.id ? "border-indigo-500 bg-indigo-50" : "border-slate-200 bg-white"}`}>
                      <span className="text-2xl">{b.cover}</span>
                      <div>
                        <div className="text-sm font-semibold">{b.title}</div>
                        <div className="text-xs text-slate-500">{b.author} • {b.level}</div>
                      </div>
                    </button>
                  ))}
                </div>
                <button onClick={() => setNewBookMode(true)} className="mt-4 w-full rounded-xl border border-dashed border-slate-300 p-3 text-center text-slate-500 hover:border-indigo-400 hover:text-indigo-600">+ Add New Book</button>
              </>
            )}

            {newBookMode && (
              <div className="space-y-3">
                <input type="text" placeholder="Book Title" value={draft.bookTitle} onChange={(e) => setDraft({ ...draft, bookTitle: e.target.value })} className="w-full rounded-xl border px-3 py-2" />
                <input type="text" placeholder="Author" value={draft.bookAuthor} onChange={(e) => setDraft({ ...draft, bookAuthor: e.target.value })} className="w-full rounded-xl border px-3 py-2" />
                <select value={draft.bookLevel} onChange={(e) => setDraft({ ...draft, bookLevel: e.target.value })} className="w-full rounded-xl border px-3 py-2">
                  <option value="">Difficulty Level</option>
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
                <div className="flex justify-between">
                  <button onClick={() => setNewBookMode(false)} className="rounded-xl bg-slate-100 px-4 py-2">Back to list</button>
                  <button disabled={!draft.bookTitle} onClick={() => setStep(3)} className={`rounded-xl px-4 py-2 font-semibold text-white ${draft.bookTitle ? "bg-indigo-600" : "bg-slate-300"}`}>Use this book</button>
                </div>
              </div>
            )}

            {!newBookMode && (
              <div className="mt-5 flex justify-between">
                <button onClick={() => setStep(1)} className="rounded-xl bg-slate-100 px-4 py-2">Back</button>
                <button disabled={!draft.bookId} onClick={() => setStep(3)} className={`rounded-xl px-4 py-2 font-semibold text-white ${draft.bookId ? "bg-indigo-600" : "bg-slate-300"}`}>Next</button>
              </div>
            )}
          </div>
        )}

        {/* Step 3: Amount */}
        {step === 3 && (
          <div>
            <div className="text-sm text-slate-600">How much did you read?</div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {[
                { label: "5", v: 5 },
                { label: "10", v: 10 },
                { label: "15", v: 15 },
                { label: "20", v: 20 },
                { label: "Custom", v: null },
              ].map(({ label, v }) => (
                <button key={label} onClick={() => setDraft({ ...draft, amount: v ?? draft.amount })} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm hover:border-indigo-400">
                  {label}
                </button>
              ))}
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
                <input type="number" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: Number(e.target.value) })} className="w-16 border-none p-0 text-right outline-none" />
                <select value={draft.unit} onChange={(e) => setDraft({ ...draft, unit: e.target.value })} className="rounded-md border border-slate-200 px-2 py-1 text-sm">
                  <option value="minutes">minutes</option>
                  <option value="pages">pages</option>
                </select>
              </div>
            </div>
            <div className="mt-5 flex justify-between">
              <button onClick={() => setStep(2)} className="rounded-xl bg-slate-100 px-4 py-2">Back</button>
              <button onClick={() => setStep(4)} className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white">Next</button>
            </div>
          </div>
        )}

        {/* Step 4: Feeling */}
        {step === 4 && (
          <div>
            <div className="text-sm text-slate-600">How did reading feel?</div>
            <div className="mt-3 flex gap-2">
              {EMOJI.map((e, i) => (
                <button key={i} onClick={() => setDraft({ ...draft, feelingIdx: i })} className={`flex h-12 w-12 items-center justify-center rounded-full text-2xl ${draft.feelingIdx === i ? "ring-4 ring-indigo-300" : "bg-slate-100"}`}>
                  {e}
                </button>
              ))}
            </div>
            <div className="mt-5 flex justify-between">
              <button onClick={() => setStep(3)} className="rounded-xl bg-slate-100 px-4 py-2">Back</button>
              <button onClick={() => setStep(5)} className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white">Next</button>
            </div>
          </div>
        )}

        {/* Step 5: Finished + Rating + Parent extras */}
        {step === 5 && (
          <div>
            <div className="mb-2 text-sm text-slate-600">Finished this book today?</div>
            <div className="flex items-center gap-2">
              <button onClick={() => setDraft({ ...draft, finished: true })} className={`rounded-xl px-4 py-2 ${draft.finished ? "bg-indigo-600 text-white" : "bg-slate-100"}`}>Yes</button>
              <button onClick={() => setDraft({ ...draft, finished: false })} className={`rounded-xl px-4 py-2 ${!draft.finished ? "bg-indigo-600 text-white" : "bg-slate-100"}`}>No</button>
            </div>
            {draft.finished && (
              <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <div className="mb-2 text-lg font-bold">You finished! Rate the book</div>
                <Stars value={draft.rating} onChange={(v) => setDraft({ ...draft, rating: v })} />
                <div className="mt-2 text-xs text-slate-500">Optional</div>
              </div>
            )}

            {/* Parent-only extras */}
            {role === 'parent' && (
              <div className="mt-5 space-y-4 rounded-2xl border border-slate-200 p-4">
                <div className="text-sm font-semibold text-slate-700">Parent comments (optional)</div>
                <div className="flex flex-wrap gap-2">
                  {PARENT_COMMENTS.map((c) => {
                    const on = draft.parentComments.includes(c);
                    return (
                      <button key={c} onClick={() => {
                        const arr = on ? draft.parentComments.filter(x=>x!==c) : [...draft.parentComments, c];
                        setDraft({ ...draft, parentComments: arr });
                      }} className={`rounded-full px-3 py-1 text-sm ${on ? 'bg-emerald-600 text-white' : 'bg-slate-100'}`}>{c}</button>
                    );
                  })}
                </div>
                <div className="text-sm font-semibold text-slate-700">Give a sticker (optional)</div>
                <div className="flex gap-2">
                  {STICKERS.map((s) => (
                    <button key={s} onClick={() => setDraft({ ...draft, parentSticker: s === draft.parentSticker ? '' : s })} className={`flex h-10 w-10 items-center justify-center rounded-full text-xl ${draft.parentSticker===s? 'ring-4 ring-emerald-300' : 'bg-slate-100'}`}>{s}</button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-6 flex justify-between">
              <button onClick={() => setStep(4)} className="rounded-xl bg-slate-100 px-4 py-2">Back</button>
              <button onClick={addLog} className="rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white">Add Log</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
