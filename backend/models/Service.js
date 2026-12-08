const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            index: true,
        },
        description: {
            type: String,
            trim: true,
        },
        specialty: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Specialty',
            default: null,
            index: true,
        },
        isActive: {
            type: Boolean,
            default: true,
            index: true,
        },
    },
    {
        timestamps: true,
        versionKey: false,
    }
);

const Service = mongoose.model('Service', serviceSchema);

module.exports = Service;
