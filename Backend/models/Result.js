const mongoose = require('mongoose');

const resultSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: [true, 'Please add a student']
  },
  course: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Course',
    required: [true, 'Please add a course']
  },
  examination: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Examination',
    required: [true, 'Please add an examination']
  },
  marksObtained: {
    type: Number,
    required: [true, 'Please add marks obtained'],
    min: 0
  },
  totalMarks: {
    type: Number,
    required: [true, 'Please add total marks'],
    min: 0
  },
  percentage: {
    type: Number,
    default: 0
  },
  grade: {
    type: String,
    enum: ['A+', 'A', 'B+', 'B', 'C', 'D', 'F'],
    default: 'F'
  },
  status: {
    type: String,
    enum: ['Pass', 'Fail'],
    default: 'Fail'
  },
  remarks: {
    type: String,
    default: ''
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Compound index to prevent duplicate result records
resultSchema.index({ student: 1, course: 1, examination: 1 }, { unique: true });

module.exports = mongoose.model('Result', resultSchema);
