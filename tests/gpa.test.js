import { describe, expect, it } from 'vitest'
import { cumulativeGPA, gradePoint, semesterGPA, standing, requiredGradePoints } from '../shared/gpa.js'

describe('gradePoint', () => {
  it('maps the Ethiopian 4.0 letter scale', () => {
    expect(gradePoint('A')).toBe(4)
    expect(gradePoint('A-')).toBe(3.75)
    expect(gradePoint('B+')).toBe(3.5)
    expect(gradePoint('B')).toBe(3)
    expect(gradePoint('C')).toBe(2)
    expect(gradePoint('D')).toBe(1)
    expect(gradePoint('F')).toBe(0)
  })

  it('is case and whitespace tolerant', () => {
    expect(gradePoint(' b+ ')).toBe(3.5)
  })

  it('returns null for an unknown grade', () => {
    expect(gradePoint('E')).toBeNull()
    expect(gradePoint('')).toBeNull()
  })
})

describe('semesterGPA', () => {
  it('weights grade points by credit hours', () => {
    const result = semesterGPA([
      { credits: 3, grade: 'A' },
      { credits: 2, grade: 'B' },
    ])
    expect(result.credits).toBe(5)
    expect(result.points).toBe(18)
    expect(result.gpa).toBe(3.6)
    expect(result.counted).toBe(2)
  })

  it('counts a fail as zero points but still counts the credits', () => {
    const result = semesterGPA([
      { credits: 3, grade: 'A' },
      { credits: 1, grade: 'F' },
    ])
    expect(result.credits).toBe(4)
    expect(result.gpa).toBe(3)
  })

  it('skips courses without a grade', () => {
    const result = semesterGPA([{ credits: 2, grade: 'A' }, { credits: 3, grade: '' }])
    expect(result.credits).toBe(2)
    expect(result.gpa).toBe(4)
  })

  it('returns a null GPA when nothing counts', () => {
    expect(semesterGPA([]).gpa).toBeNull()
    expect(semesterGPA([{ credits: 0, grade: 'A' }]).gpa).toBeNull()
  })
})

describe('cumulativeGPA', () => {
  it('weights across every semester', () => {
    const { cgpa, credits } = cumulativeGPA([
      [{ credits: 5, grade: 'A' }],
      [{ credits: 5, grade: 'C' }],
    ])
    expect(credits).toBe(10)
    expect(cgpa).toBe(3)
  })
})

describe('standing', () => {
  it('applies the classification bands', () => {
    expect(standing(3.8).label).toBe('Great Distinction')
    expect(standing(3.55).label).toBe('Distinction')
    expect(standing(3).label).toBe('Very Good')
    expect(standing(2.8).label).toBe('Good')
    expect(standing(2.2).label).toBe('Satisfactory')
    expect(standing(1.5).label).toBe('Needs improvement')
    expect(standing(null)).toBeNull()
  })
})

describe('requiredGradePoints', () => {
  it('reports the grade points per new credit needed for a target CGPA', () => {
    const current = { credits: 30, points: 90, gpa: 3 }
    const result = requiredGradePoints(current, 3.5, 15)
    // (3.5 * 45 - 90) / 15 = 4.5
    expect(result.gradePoints).toBe(4.5)
  })

  it('returns null for nonsense input', () => {
    expect(requiredGradePoints({ credits: 10, points: 30 }, 0, 5)).toBeNull()
    expect(requiredGradePoints({ credits: 10, points: 30 }, 3.5, 0)).toBeNull()
  })
})
