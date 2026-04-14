import mongoose, { Schema, type Document, type Model } from "mongoose"

export interface IUser extends Document {
  googleId: string
  email: string
  name: string
  picture?: string
  username: string
  hasSetUsername: boolean
  lastUsernameChangeAt: Date
  lastActiveAt: Date
  createdAt: Date
  updatedAt: Date
}

const UserSchema = new Schema<IUser>(
  {
    googleId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
      lowercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    picture: {
      type: String,
    },
    username: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
      lowercase: true,
      match: [/^[a-z0-9_-]+$/, "Username can only contain lowercase letters, numbers, underscores and hyphens"],
    },
    hasSetUsername: {
      type: Boolean,
      required: true,
      default: false,
      index: true,
    },
    lastUsernameChangeAt: {
      type: Date,
      required: true,
      default: () => new Date(),
    },
    lastActiveAt: {
      type: Date,
      required: true,
      default: () => new Date(),
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: { _id?: { toString: () => string }; __v?: number; id?: string }) => {
        if (ret._id) {
          ret.id = ret._id.toString()
        }
        delete ret._id
        delete ret.__v
      },
    },
  },
)

const User: Model<IUser> = mongoose.models.User || mongoose.model<IUser>("User", UserSchema)

export default User
