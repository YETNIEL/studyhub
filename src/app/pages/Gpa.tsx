/**
 * GPA planner for the Ethiopian 4.0 scale.
 * All maths lives in shared/gpa.js; this page only collects input and shows it.
 */
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Calculator, Plus, Trash2 } from 'lucide-react'

import { GRADES, requiredGradePoints } from '../../../shared/gpa.js'
import { plural } from '../lib/format'
import { api, type GpaSemester } from '../lib/api'
import { Badge, Button, Card, Dialog, EmptyState, Field, Input, PageHeader, Select, Skeleton, useToast } from '../components/ui'

function AddCourseForm({ semesterId }: { semesterId: string }) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const [code, setCode] = useState('')
  const [credits, setCredits] = useState('3')
  const [grade, setGrade] = useState('A')

  const add = useMutation({
    mutationFn: () => api.gpa.addCourse({ semesterId, code, credits: Number(credits), grade }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['gpa'] })
      setCode('')
      toast('Course added')
    },
    onError: (error: Error) => toast(error.message, 'danger'),
  })

  return (
    <div className="flex flex-wrap items-end gap-2 border-t border-line px-4 py-3">
      <Field label="Course" className="min-w-[120px] flex-1">
        <Input value={code} onChange={(event) => setCode(event.target.value)} placeholder="CoSc 201" />
      </Field>
      <Field label="Credits" className="w-24">
        <Input type="number" min={0} max={30} step={0.5} value={credits} onChange={(event) => setCredits(event.target.value)} />
      </Field>
      <Field label="Grade" className="w-24">
        <Select value={grade} onChange={(event) => setGrade(event.target.value)}>
          {GRADES.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </Select>
      </Field>
      <Button variant="primary" loading={add.isPending} disabled={!code.trim()} onClick={() => add.mutate()}>
        <Plus /> Add
      </Button>
    </div>
  )
}

function SemesterCard({ semester, onDelete }: { semester: GpaSemester; onDelete: () => void }) {
  const queryClient = useQueryClient()
  const toast = useToast()

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['gpa'] })

  const remove = useMutation({
    mutationFn: (courseId: string) => api.gpa.removeCourse(courseId),
    onSuccess: () => void refresh(),
    onError: (error: Error) => toast(error.message, 'danger'),
  })

  const setGrade = useMutation({
    mutationFn: (input: { id: string; grade: string }) => api.gpa.updateCourse(input.id, { grade: input.grade }),
    onSuccess: () => void refresh(),
    onError: (error: Error) => toast(error.message, 'danger'),
  })

  return (
    <Card className="overflow-hidden">
      <header className="flex items-center justify-between gap-3 px-4 py-3">
        <div>
          <p className="text-[14px] font-semibold">{semester.name}</p>
          <p className="text-[12px] text-faint">
            {semester.term} · {semester.year} · {semester.credits} credits
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Badge tone={semester.gpa === null ? 'neutral' : semester.gpa >= 3 ? 'success' : semester.gpa >= 2 ? 'warning' : 'danger'}>
            GPA {semester.gpa === null ? '–' : semester.gpa.toFixed(2)}
          </Badge>
          <Button variant="ghost" size="icon-sm" aria-label={`Delete ${semester.name}`} onClick={onDelete}>
            <Trash2 />
          </Button>
        </div>
      </header>

      {semester.courses.length === 0 ? (
        <p className="px-4 pb-2 text-[12.5px] text-faint">No courses yet.</p>
      ) : (
        <table className="w-full text-left text-[13px]">
          <thead className="bg-surface-2 text-[11.5px] uppercase tracking-wide text-faint">
            <tr>
              <th className="px-4 py-1.5 font-medium">Code</th>
              <th className="py-1.5 font-medium">Credits</th>
              <th className="py-1.5 font-medium">Grade</th>
              <th className="py-1.5 font-medium">Points</th>
              <th className="px-4 py-1.5" />
            </tr>
          </thead>
          <tbody>
            {semester.courses.map((course) => (
              <tr key={course.id} className="border-t border-line">
                <td className="px-4 py-2 font-medium">{course.code}</td>
                <td className="py-2 text-muted">{course.credits}</td>
                <td className="py-2">
                  <Select
                    className="w-20"
                    value={course.grade}
                    onChange={(event) => setGrade.mutate({ id: course.id, grade: event.target.value })}
                    aria-label={`Grade for ${course.code}`}
                  >
                    {GRADES.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </Select>
                </td>
                <td className="py-2 text-muted">{course.gradePoint === null ? '–' : (course.gradePoint * course.credits).toFixed(2)}</td>
                <td className="px-4 py-2 text-right">
                  <Button variant="ghost" size="icon-sm" aria-label={`Remove ${course.code}`} onClick={() => remove.mutate(course.id)}>
                    <Trash2 />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <AddCourseForm semesterId={semester.id} />
    </Card>
  )
}

export function Gpa() {
  const queryClient = useQueryClient()
  const toast = useToast()
  const report = useQuery({ queryKey: ['gpa'], queryFn: api.gpa.report })

  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [year, setYear] = useState(String(new Date().getFullYear()))
  const [term, setTerm] = useState('Semester 1')

  const [target, setTarget] = useState('3.5')
  const [plannedCredits, setPlannedCredits] = useState('15')

  const addSemester = useMutation({
    mutationFn: () => api.gpa.addSemester({ name, year: Number(year), term }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['gpa'] })
      setOpen(false)
      setName('')
      toast('Semester added')
    },
    onError: (error: Error) => toast(error.message, 'danger'),
  })

  const removeSemester = useMutation({
    mutationFn: (id: string) => api.gpa.removeSemester(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['gpa'] })
      toast('Semester removed')
    },
    onError: (error: Error) => toast(error.message, 'danger'),
  })

  const data = report.data
  const plan = data
    ? requiredGradePoints({ credits: data.credits, points: data.points, gpa: data.cgpa }, Number(target), Number(plannedCredits))
    : null

  return (
    <div className="space-y-5">
      <PageHeader
        title="GPA"
        subtitle="Semester and cumulative GPA on the 4.00 scale. Grades are credit-weighted."
        actions={
          <Button variant="primary" onClick={() => setOpen(true)}>
            <Plus /> Add semester
          </Button>
        }
      />

      {report.isLoading && <Skeleton className="h-40" />}

      {data && (
        <div className="grid gap-3 sm:grid-cols-[1.3fr_1fr]">
          <Card className="p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[12.5px] font-medium text-muted">Cumulative GPA</p>
                <p className="mt-1 text-[38px] font-semibold leading-none tracking-[-0.03em]">{data.cgpa === null ? '–' : data.cgpa.toFixed(2)}</p>
              </div>
              {data.standing && <Badge tone={data.standing.tone as 'success' | 'info' | 'warning' | 'danger'}>{data.standing.label}</Badge>}
            </div>
            <p className="mt-3 text-[12.5px] text-muted">
              {data.credits} credit hours · {data.points} grade points · {plural(data.semesters.length, 'semester')}
            </p>
          </Card>

          <Card className="p-5">
            <p className="text-[12.5px] font-medium text-muted">What do I need?</p>
            <p className="mt-1 text-[12px] text-faint">Required average grade point for a target CGPA.</p>
            <div className="mt-3 flex gap-2">
              <Input aria-label="Target CGPA" type="number" step="0.05" min="0" max="4" value={target} onChange={(event) => setTarget(event.target.value)} />
              <Input aria-label="Planned credits" type="number" step="1" min="1" max="60" value={plannedCredits} onChange={(event) => setPlannedCredits(event.target.value)} />
            </div>
            <p className="mt-3 text-[13px]">
              {plan
                ? plan.gradePoints > 4
                  ? `Not reachable with ${plannedCredits} credits — that needs ${plan.gradePoints.toFixed(2)} points per credit.`
                  : `Average ${plan.gradePoints.toFixed(2)} grade points per credit.`
                : 'Add courses first.'}
            </p>
          </Card>
        </div>
      )}

      {data && data.semesters.length === 0 && (
        <Card>
          <EmptyState
            icon={<Calculator />}
            title="No semesters yet"
            description="Add a semester, then enter each course with its credit hours and grade."
            action={
              <Button variant="primary" onClick={() => setOpen(true)}>
                Add semester
              </Button>
            }
          />
        </Card>
      )}

      <div className="space-y-3">
        {data?.semesters.map((semester) => (
          <SemesterCard
            key={semester.id}
            semester={semester}
            onDelete={() => {
              if (confirm(`Delete ${semester.name} and its courses?`)) removeSemester.mutate(semester.id)
            }}
          />
        ))}
      </div>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Add semester"
        footer={
          <>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={addSemester.isPending} disabled={!name.trim()} onClick={() => addSemester.mutate()}>
              Add semester
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Name">
            <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Year 2, Semester 1" autoFocus />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Year">
              <Input type="number" min={2000} max={2100} value={year} onChange={(event) => setYear(event.target.value)} />
            </Field>
            <Field label="Term">
              <Select value={term} onChange={(event) => setTerm(event.target.value)}>
                <option>Semester 1</option>
                <option>Semester 2</option>
                <option>Summer</option>
              </Select>
            </Field>
          </div>
        </div>
      </Dialog>
    </div>
  )
}
