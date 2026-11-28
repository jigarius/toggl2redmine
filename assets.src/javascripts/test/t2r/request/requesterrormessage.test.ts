import {expect} from 'chai'
import {getRequestErrorMessage} from '../../../t2r/request'

describe('request.getRequestErrorMessage', () => {
  it('returns null without a response', () => {
    expect(getRequestErrorMessage(undefined)).to.be.null
    expect(getRequestErrorMessage({})).to.be.null
    expect(getRequestErrorMessage({responseJSON: {}})).to.be.null
  })

  it('returns a string error, trimmed', () => {
    const xhr = {responseJSON: {errors: " Incorrect username and/or password\n"}}
    expect(getRequestErrorMessage(xhr)).to.equal('Incorrect username and/or password')
  })

  it('joins an array of errors', () => {
    const xhr = {responseJSON: {errors: ['First problem.', 'Second problem.']}}
    expect(getRequestErrorMessage(xhr)).to.equal('First problem. Second problem.')
  })

  it('ignores empty, non-string and overly long errors', () => {
    expect(getRequestErrorMessage({responseJSON: {errors: ['', '  ']}})).to.be.null
    expect(getRequestErrorMessage({responseJSON: {errors: [42, null]}})).to.be.null
    expect(getRequestErrorMessage({responseJSON: {errors: 'x'.repeat(201)}})).to.be.null
  })
})
