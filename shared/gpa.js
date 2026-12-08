/**
 * GPA maths for Ethiopian university grading.
 *
 * Assumption (stated in the README): the common 4.00 letter scale used by
 * Ethiopian public universities, where A = 4.00, A- = 3.75 ... F = 0.
 * Both semester GPA and cumulative GPA are credit-hour weighted.
 */

export const GRADE_POINTS = Object.freeze({
  A: 4.0,
  'A-': 3.75,
  'B+': 3.5,
  B: 3.0,
  'B-': 2.75,
  'C+': 2.5,
  C: 2.0,
  'C-': 1.75,
  D: 1.0,
  F: 0,
})

/** Letter grades in descending order, for pickers and ordering. */
export const GRADES = Object.keys(GRADE_POINTS)

/** Normalise user input: "b+" -> "B+", " a " -> "A". */
export function normalizeGrade(grade) {
  return String(grade ?? '').trim().toUpperCase()
}

/** Grade point for a letter grade, or null when the grade is unknown. */
export function gradePoint(grade) {
  const key = normalizeGrade(grade)
  return Object.hasOwn(GRADE_POINTS, key) ? GRADE_POINTS[key] : null
}

function toCredits(value) {
  const credits = Number(value)
  if (!Number.isFinite(credits) || credits < 0) return 0
  return credits
}

/**
 * Credit-weighted GPA of one semester.
 * Courses without a known grade or with 0 credits are skipped.
 *
 * @param {{credits:number, grade:string}[]} courses
 * @returns {{gpa:number|null, credits:number, points:number, counted:number}}
 */
export function semesterGPA(courses) {
  let credits = 0
  let points = 0
  let counted = 0
  for (const course of courses ?? []) {
    const point = gradePoint(course?.grade)
    const credit = toCredits(course?.credits)
    if (point === null || credit === 0) continue
    credits += credit
    points += point * credit
    counted += 1
  }
  return {
    gpa: credits > 0 ? round2(points / credits) : null,
    credits: round2(credits),
    points: round2(points),
    counted,
  }
}

/**
 * Cumulative GPA across semesters (each semester being a list of courses).
 * @param {{credits:number, grade:string}[][]} semesters
 */
export function cumulativeGPA(semesters) {
  const all = (semesters ?? []).flat()
  const { gpa, credits, points, counted } = semesterGPA(all)
  return { cgpa: gpa, credits, points, counted }
}

/**
 * Standing label for a GPA, using the usual Ethiopian degree classification
 * bands. Returns null for a missing GPA.
 */
export function standing(gpa) {
  if (gpa === null || gpa === undefined || !Number.isFinite(gpa)) return null
  if (gpa >= 3.75) return { label: 'Great Distinction', tone: 'success' }
  if (gpa >= 3.5) return { label: 'Distinction', tone: 'success' }
  if (gpa >= 3.0) return { label: 'Very Good', tone: 'info' }
  if (gpa >= 2.75) return { label: 'Good', tone: 'info' }
  if (gpa >= 2.0) return { label: 'Satisfactory', tone: 'warning' }
  return { label: 'Needs improvement', tone: 'danger' }
}

/**
 * Credits still needed at a target grade to reach a target CGPA.
 * Useful for "what do I need this semester?" planning.
 *
 * @param {{credits:number, points:number, gpa:number|null}} current result from cumulativeGPA
 * @param {number} targetGPA
 * @param {number} plannedCredits
 */
export function requiredGradePoints(current, targetGPA, plannedCredits) {
  const credits = toCredits(plannedCredits)
  if (!(targetGPA > 0) || credits === 0) return null
  const earnedCredits = toCredits(current?.credits)
  const earnedPoints = Number(current?.points) || 0
  const needed = targetGPA * (earnedCredits + credits) - earnedPoints
  return {
    gradePoints: round2(needed / credits),
    totalPoints: round2(needed),
  }
}

function round2(value) {
  return Math.round(value * 100) / 100
}
