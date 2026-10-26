const mongoose = require('mongoose');

const examinationSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please add an exam name'],
    trim: true
  },
  course: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Course',
    required: [true, 'Please add a course']
  },
  examType: {
    type: String,
    required: [true, 'Please add exam type'],
    enum: ['Mid-term', 'Final', 'Assignment', 'Quiz', 'Practical']
  },
  date: {
    type: Date,
    required: [true, 'Please add exam date']
  },
  time: {
    type: String,
    required: [true, 'Please add exam time']
  },
  venue: {
    type: String,
    default: ''
  },
  totalMarks: {
    type: Number,
    required: [true, 'Please add total marks'],
    default: 100
  },
  passingMarks: {
    type: Number,
    required: [true, 'Please add passing marks'],
    default: 40
  },
  status: {
    type: String,
    enum: ['Scheduled', 'Completed', 'Cancelled'],
    default: 'Scheduled'
  },
  description: {
    type: String,
    default: ''
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Examination', examinationSchema);
