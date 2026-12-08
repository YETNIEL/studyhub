/**
 * Practice page: a Monaco editor for writing out algorithms by hand.
 *
 * Deliberately a scratchpad - StudyHub does not execute code (no sandbox on
 * this stack). The value is in writing the solution from memory and comparing
 * with the reference. Progress is kept in localStorage, so it works offline.
 */
import { useState } from 'react'
import Editor from '@monaco-editor/react'
import { CheckCircle2, ChevronRight, Lightbulb, RotateCcw } from 'lucide-react'

import '../lib/monaco'
import { Badge, Button, Card, EmptyState, PageHeader } from '../components/ui'

interface Problem {
  id: string
  title: string
  course: string
  prompt: string
  hints: string[]
  starter: string
  solution: string
}

const PROBLEMS: Problem[] = [
  {
    id: 'two-sum',
    title: 'Two Sum',
    course: 'CoSc 201',
    prompt:
      'Given an array of integers `nums` and an integer `target`, return the indices of the two numbers that add up to `target`.\n\nEach input has exactly one solution and you may not use the same element twice. Aim for one pass with a hash map: O(n) time, O(n) space.',
    hints: ['Store value -> index as you walk the array.', 'Check for target - current before inserting.'],
    starter: `function twoSum(nums, target) {
  // your code
}

console.log(twoSum([2, 7, 11, 15], 9)) // [0, 1]
`,
    solution: `function twoSum(nums, target) {
  const seen = new Map()
  for (let i = 0; i < nums.length; i += 1) {
    const need = target - nums[i]
    if (seen.has(need)) return [seen.get(need), i]
    seen.set(nums[i], i)
  }
  return []
}`,
  },
  {
    id: 'valid-parentheses',
    title: 'Valid Parentheses',
    course: 'CoSc 201',
    prompt:
      'Given a string containing just the characters "(", ")", "{", "}", "[" and "]", decide if the brackets are balanced.\n\nOpen brackets must close in the correct order, and every open bracket needs a matching close.',
    hints: ['A stack is the natural fit.', 'Push opens; on a close, pop and compare.'],
    starter: `function isValid(s) {
  // your code
}

console.log(isValid('({[]})')) // true
console.log(isValid('(]'))     // false
`,
    solution: `function isValid(s) {
  const pairs = { ')': '(', '}': '{', ']': '[' }
  const stack = []
  for (const char of s) {
    if (char === '(' || char === '{' || char === '[') stack.push(char)
    else if (stack.pop() !== pairs[char]) return false
  }
  return stack.length === 0
}`,
  },
  {
    id: 'binary-search',
    title: 'Binary Search',
    course: 'CoSc 201',
    prompt:
      'Write `binarySearch(sorted, target)` returning the index of `target` in a sorted array, or -1.\n\nUse a half-open range `[low, high)` to avoid off-by-one mistakes. Complexity must be O(log n).',
    hints: ['mid = low + Math.floor((high - low) / 2)', 'Loop while low < high.'],
    starter: `function binarySearch(sorted, target) {
  // your code
}

console.log(binarySearch([1, 3, 5, 7, 9], 7)) // 3
`,
    solution: `function binarySearch(sorted, target) {
  let low = 0
  let high = sorted.length
  while (low < high) {
    const mid = low + Math.floor((high - low) / 2)
    if (sorted[mid] === target) return mid
    if (sorted[mid] < target) low = mid + 1
    else high = mid
  }
  return -1
}`,
  },
  {
    id: 'normalize',
    title: 'Third Normal Form',
    course: 'CoSc 341',
    prompt:
      'You are given `enrollments(studentId, studentName, courseCode, courseTitle, instructorId, instructorOffice)`.\n\nThe relation is in 1NF. Identify the transitive dependencies and describe the 3NF decomposition in comments, then write the schema in SQL.',
    hints: [
      'studentId -> studentName is a partial dependency on the composite key.',
      'instructorId -> instructorOffice is transitive.',
    ],
    starter: `-- students(studentId, studentName)
-- courses(courseCode, courseTitle)
-- instructors(instructorId, instructorOffice)
-- enrollments(studentId, courseCode, instructorId)
`,
    solution: `CREATE TABLE students (
  student_id   INTEGER PRIMARY KEY,
  student_name TEXT NOT NULL
);

CREATE TABLE instructors (
  instructor_id     INTEGER PRIMARY KEY,
  instructor_office TEXT
);

CREATE TABLE courses (
  course_code  TEXT PRIMARY KEY,
  course_title TEXT NOT NULL,
  instructor_id INTEGER REFERENCES instructors (instructor_id)
);

CREATE TABLE enrollments (
  student_id  INTEGER REFERENCES students (student_id),
  course_code TEXT REFERENCES courses (course_code),
  PRIMARY KEY (student_id, course_code)
);`,
  },
]

const DONE_KEY = 'studyhub.code.done.v1'
const CODE_KEY = 'studyhub.code.draft.v1'

function readDone(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(DONE_KEY) ?? '{}') as Record<string, boolean>
  } catch {
    return {}
  }
}

function readDrafts(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(CODE_KEY) ?? '{}') as Record<string, string>
  } catch {
    return {}
  }
}

export function Code() {
  const [selectedId, setSelectedId] = useState(PROBLEMS[0].id)
  const [drafts, setDrafts] = useState<Record<string, string>>(readDrafts)
  const [done, setDone] = useState<Record<string, boolean>>(readDone)
  const [showSolution, setShowSolution] = useState(false)
  const [hintIndex, setHintIndex] = useState(0)

  const problem = PROBLEMS.find((entry) => entry.id === selectedId) ?? PROBLEMS[0]
  const value = drafts[problem.id] ?? problem.starter

  const updateCode = (next: string) => {
    const updated = { ...drafts, [problem.id]: next }
    setDrafts(updated)
    try {
      localStorage.setItem(CODE_KEY, JSON.stringify(updated))
    } catch {
      /* storage full: keep working in memory */
    }
  }

  const toggleDone = () => {
    const updated = { ...done, [problem.id]: !done[problem.id] }
    setDone(updated)
    try {
      localStorage.setItem(DONE_KEY, JSON.stringify(updated))
    } catch {
      /* ignore */
    }
  }

  const completed = PROBLEMS.filter((entry) => done[entry.id]).length

  return (
    <div className="space-y-5">
      <PageHeader
        title="Practice"
        subtitle="Write the algorithm from memory, then check the reference. Nothing runs here."
        actions={<Badge tone="accent">{completed}/{PROBLEMS.length} done</Badge>}
      />

      <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
        <nav
          className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:flex-col lg:overflow-visible"
          aria-label="Problems"
        >
          {PROBLEMS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => {
                setSelectedId(entry.id)
                setShowSolution(false)
                setHintIndex(0)
              }}
              className={`flex min-w-[170px] items-center gap-2 rounded-control border px-3 py-2 text-left text-[13px] transition-colors lg:min-w-0 ${
                entry.id === problem.id ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-surface text-fg hover:bg-surface-2'
              }`}
            >
              {done[entry.id] ? <CheckCircle2 className="size-4 shrink-0 text-success" /> : <ChevronRight className="size-4 shrink-0 text-faint" />}
              <span className="min-w-0">
                <span className="block truncate font-medium">{entry.title}</span>
                <span className="block text-[11px] text-faint">{entry.course}</span>
              </span>
            </button>
          ))}
        </nav>

        <div className="space-y-3">
          <Card className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold">{problem.title}</h2>
                <p className="text-[11.5px] text-faint">{problem.course}</p>
              </div>
              <Button size="sm" variant={done[problem.id] ? 'primary' : 'secondary'} onClick={toggleDone}>
                {done[problem.id] ? 'Marked done' : 'Mark done'}
              </Button>
            </div>
            <p className="mt-3 whitespace-pre-wrap text-[13px] leading-relaxed text-muted">{problem.prompt}</p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                onClick={() => setHintIndex((current) => Math.min(problem.hints.length, current + 1))}
                disabled={hintIndex >= problem.hints.length}
              >
                <Lightbulb /> Hint {hintIndex}/{problem.hints.length}
              </Button>
              <Button size="sm" onClick={() => setShowSolution((current) => !current)}>
                {showSolution ? 'Hide reference' : 'Show reference'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => updateCode(problem.starter)}>
                <RotateCcw /> Reset draft
              </Button>
            </div>

            {hintIndex > 0 && (
              <ul className="mt-3 space-y-1 rounded-control bg-warning-soft p-3 text-[12.5px] text-warning">
                {problem.hints.slice(0, hintIndex).map((hint) => (
                  <li key={hint}>• {hint}</li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="overflow-hidden">
            <div className="border-b border-line px-4 py-2 text-[12px] text-faint">Your solution · saved on this device</div>
            <Editor
              height="340px"
              defaultLanguage="javascript"
              language={problem.id === 'normalize' ? 'sql' : 'javascript'}
              value={value}
              onChange={(next) => updateCode(next ?? '')}
              theme="light"
              options={{
                minimap: { enabled: false },
                fontSize: 13,
                lineNumbers: 'on',
                scrollBeyondLastLine: false,
                padding: { top: 12, bottom: 12 },
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                tabSize: 2,
              }}
            />
          </Card>

          {showSolution ? (
            <Card className="overflow-hidden">
              <div className="border-b border-line px-4 py-2 text-[12px] text-faint">Reference solution</div>
              <pre className="scrollbar-thin overflow-x-auto p-4 text-[12.5px] leading-relaxed">
                <code>{problem.solution}</code>
              </pre>
            </Card>
          ) : (
            <EmptyState
              title="No peeking yet"
              description="Try the problem in the editor first. Reveal the reference when you are done."
            />
          )}
        </div>
      </div>
    </div>
  )
}
