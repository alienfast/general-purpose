import { setLocale } from './yup.ts'

setLocale({
  array: {
    max: 'array.max', // '${path} field must have less than ${max} items',
    min: 'array.min', // '${path} field must have at least ${min} items'
    // required: 'required', // '${path} is a required field'
  },
  date: {
    max: 'date.max', // '${path} field must be at earlier than ${max}',
    min: 'date.min', // '${path} field must be later than ${min}'
  },
  mixed: {
    default: 'mixed.default', // '${path} is invalid'
    notNull: 'mixed.notNull',
    notOneOf: 'mixed.notOneOf', // '${path} must not be one the following values = ${values}',
    notType: 'mixed.notType', // '${path} must be a `${type}` type  got = "${value}" instead'
    oneOf: 'mixed.oneOf', // '${path} must be one the following values = ${values}'
    required: 'required', // '${path} is a required field'
  },
  number: {
    integer: 'number.integer', // '${path} must be an integer',
    max: 'number.max', // '${path} must be less than or equal to ${max}'
    min: 'number.min', // '${path} must be greater than or equal to ${min}'
    moreThan: 'number.moreThan', // '${path} must be greater than ${more}'
    negative: 'number.negative', // '${path} must be a negative number'
    positive: 'number.positive', // '${path} must be a positive number'
  },
  object: {
    noUnknown: 'object.noUnknown', // '${path} field cannot have keys not specified in the object shape'
  },
  string: {
    email: 'string.email', // '${path} must be a valid email'
    lowercase: 'string.lowercase', // '${path} must be a lowercase string'
    matches: 'string.matches', // '${path} must match the following = "${regex}"'
    max: 'string.max', // '${path} must be at most ${max} characters'
    min: 'string.min', // '${path} must be at least ${min} characters'
    // required: 'required', // '${path} is a required field'
    trim: 'string.trim', // '${path} must be a trimmed string'
    uppercase: 'string.uppercase', // '${path} must be a upper case string',
    url: 'string.url', // '${path} must be a valid URL'
  },
})
