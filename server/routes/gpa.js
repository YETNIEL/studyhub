/**
 * /api/gpa - semesters, courses and the computed GPA.
 * The maths comes from shared/gpa.js so the client can show the same numbers
 * without a round trip.
 */
import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import { cumulativeGPA, gradePoint, semesterGPA, standing } from '../../shared/gpa.js'
import { badRequest, notFound, optionalString, requireNumber, requireString } from '../lib/validate.js'

const toCourse = (row) => ({
  id: row.id,
  semesterId: row.semester_id,
  code: row.code,
  title: row.title,
  credits: row.credits,
  grade: row.grade,
  gradePoint: gradePoint(row.grade),
})

async function readSemesters(db) {
  const semesters = await db.prepare('SELECT * FROM semesters ORDER BY year DESC, term ASC, created_at ASC').all()
  const courses = await db.prepare('SELECT * FROM courses ORDER BY code ASC').all()
  const bySemester = new Map()
  for (const course of courses) {
    const list = bySemester.get(course.semester_id) ?? []
    list.push(toCourse(course))
    bySemester.set(course.semester_id, list)
  }

  const shaped = semesters.map((semester) => {
    const list = bySemester.get(semester.id) ?? []
    const gpa = semesterGPA(list)
    return {
      id: semester.id,
      name: semester.name,
      year: semester.year,
      term: semester.term,
      courses: list,
      gpa: gpa.gpa,
      credits: gpa.credits,
      points: gpa.points,
    }
  })

  const total = cumulativeGPA(shaped.map((semester) => semester.courses))
  return {
    semesters: shaped,
    cgpa: total.cgpa,
    credits: total.credits,
    points: total.points,
    standing: standing(total.cgpa),
  }
}

function requireGrade(value) {
  const grade = requireString(value, 'grade', { max: 2 })
  if (gradePoint(grade) === null) throw badRequest(`Unknown grade: ${grade}`)
  return grade.toUpperCase()
}

export function gpaRouter(db) {
  const router = Router()

  router.get('/', async (_req, res) => {
    res.json(await readSemesters(db))
  })

  router.post('/semesters', async (req, res) => {
    const name = requireString(req.body?.name, 'name', { max: 80 })
    const year = requireNumber(req.body?.year, 'year', { min: 2000, max: 2100, fallback: new Date().getFullYear() })
    const term = requireString(req.body?.term ?? 'Semester 1', 'term', { max: 30 })
    const semester = { id: randomUUID(), name, year, term, created_at: Date.now() }
    await db.prepare('INSERT INTO semesters (id, name, year, term, created_at) VALUES (@id, @name, @year, @term, @created_at)').run(semester)
    res.status(201).json(await readSemesters(db))
  })

  router.delete('/semesters/:id', async (req, res) => {
    const semester = await db.prepare('SELECT id FROM semesters WHERE id = ?').get(req.params.id)
    if (!semester) throw notFound('Semester not found')
    // See decks.js: do not rely on ON DELETE CASCADE on the hosted database.
    await db.prepare('DELETE FROM courses WHERE semester_id = ?').run(semester.id)
    await db.prepare('DELETE FROM semesters WHERE id = ?').run(semester.id)
    res.status(204).end()
  })

  router.post('/courses', async (req, res) => {
    const semesterId = requireString(req.body?.semesterId, 'semesterId', { max: 64 })
    if (!(await db.prepare('SELECT id FROM semesters WHERE id = ?').get(semesterId))) throw notFound('Semester not found')
    const code = requireString(req.body?.code, 'code', { max: 16 })
    const title = optionalString(req.body?.title, 'title', { max: 120 })
    const credits = requireNumber(req.body?.credits, 'credits', { min: 0, max: 30 })
    const grade = requireGrade(req.body?.grade)

    const course = { id: randomUUID(), semester_id: semesterId, code, title, credits, grade, created_at: Date.now() }
    await db.prepare(
      'INSERT INTO courses (id, semester_id, code, title, credits, grade, created_at) VALUES (@id, @semester_id, @code, @title, @credits, @grade, @created_at)',
    ).run(course)
    res.status(201).json(await readSemesters(db))
  })

  router.patch('/courses/:id', async (req, res) => {
    const existing = await db.prepare('SELECT * FROM courses WHERE id = ?').get(req.params.id)
    if (!existing) throw notFound('Course not found')
    const code = req.body?.code === undefined ? existing.code : requireString(req.body.code, 'code', { max: 16 })
    const title = req.body?.title === undefined ? existing.title : optionalString(req.body.title, 'title', { max: 120 })
    const credits = req.body?.credits === undefined ? existing.credits : requireNumber(req.body.credits, 'credits', { min: 0, max: 30 })
    const grade = req.body?.grade === undefined ? existing.grade : requireGrade(req.body.grade)
    await db.prepare('UPDATE courses SET code = ?, title = ?, credits = ?, grade = ? WHERE id = ?').run(code, title, credits, grade, existing.id)
    res.json(await readSemesters(db))
  })

  router.delete('/courses/:id', async (req, res) => {
    const existing = await db.prepare('SELECT id FROM courses WHERE id = ?').get(req.params.id)
    if (!existing) throw notFound('Course not found')
    await db.prepare('DELETE FROM courses WHERE id = ?').run(existing.id)
    res.status(204).end()
  })

  return router
}
