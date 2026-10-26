const mongoose = require('mongoose');

const programSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please add a program name'],
    unique: true,
    trim: true
  },
  code: {
    type: String,
    required: [true, 'Please add a program code'],
    unique: true,
    uppercase: true,
    trim: true
  },
  duration: {
    type: Number,
    required: [true, 'Please add program duration (in years)']
  },
  department: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Department',
    required: [true, 'Please add a department']
  },
  description: {
    type: String,
    default: ''
  },
  status: {
    type: String,
    enum: ['Active', 'Inactive'],
    default: 'Active'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Program', programSchema);
