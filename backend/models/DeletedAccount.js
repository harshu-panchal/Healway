const mongoose = require('mongoose');

// What the admin keeps after someone deletes their own profile
const deletedAccountSchema = new mongoose.Schema(
  {
    accountId: { type: mongoose.Schema.Types.ObjectId, required: true },
    role: { type: String, enum: ['patient', 'doctor'], required: true },
    name: { type: String, trim: true },
    phone: { type: String, trim: true },
    email: { type: String, trim: true },
    reason: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model('DeletedAccount', deletedAccountSchema);
