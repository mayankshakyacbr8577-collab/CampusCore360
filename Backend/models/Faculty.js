const mongoose = require('mongoose');

const facultySchema = new mongoose.Schema({
  facultyId: {
    type: String,
    required: [true, 'Please add a faculty ID'],
    unique: true,
    trim: true
  },
  name: {
    type: String,
    required: [true, 'Please add a name'],
    trim: true
  },
  email: {
    type: String,
    required: [true, 'Please add an email'],
    unique: true,
    lowercase: true,
    trim: true
  },
  // Links this faculty record to a login account (User.role = 'faculty')
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  phone: {
    type: String,
    default: ''
  },
  department: {
    type: String,
    required: [true, 'Please add a department'],
    enum: ['Computer Science', 'Electronics', 'Mathematics', 'Physics', 'Chemistry', 'Civil', 'Mechanical', 'Electrical', 'Other']
  },
  designation: {
    type: String,
    required: [true, 'Please add a designation'],
    enum: ['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'HOD']
  },
  qualification: {
    type: String,
    default: ''
  },
  joiningDate: {
    type: Date,
    default: Date.now
  },
  address: {
    type: String,
    default: ''
  },
  dateOfBirth: {
    type: Date,
    default: null
  },
  gender: {
    type: String,
    enum: ['Male', 'Female', 'Other'],
    default: 'Other'
  },
  avatar: {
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
}, {
  // autoIndex:false is INTENTIONAL and PERMANENT for this model.
  // ALL future index additions, removals, or modifications for the
  // faculties collection require explicit reviewed migration scripts
  // (see scripts/migrate-userid-indexes.js for the pattern). Do NOT
  // rely on Mongoose autoIndex — it is disabled to prevent startup
  // races and conflicts with audited index state. The current
  // migration script handles ONLY the userId_unique_link index; it
  // does not manage any other indexes for this collection.
  autoIndex: false
});

// One-to-one enforcement: at most one Faculty may point at a given User.
// Partial filter keeps null/missing userId values legal for unlinked records.
facultySchema.index({ userId: 1 }, {
  name: 'userId_unique_link',
  unique: true,
  partialFilterExpression: { userId: { $type: 'objectId' } }
});

module.exports = mongoose.model('Faculty', facultySchema);
