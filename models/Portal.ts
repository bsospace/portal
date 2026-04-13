import mongoose, { Schema, type Document, type Model } from "mongoose"
import bcrypt from "bcryptjs"

type PortalJsonShape = {
  _id?: { toString: () => string }
  __v?: number
  id?: string
  isPrivate?: boolean
  accessKey?: string
}

// Link interface
export interface ILink {
  title: string
  url: string
  description?: string
  icon?: string
}

export type BlockType = "link" | "text" | "image" | "sticker" | "embed" | "divider" | "header"

export interface IBlock {
  id: string
  type: BlockType
  order: number
  content: Record<string, unknown>
  style?: Record<string, unknown>
}

export interface IPortalTheme {
  preset?: string
  colors?: {
    primary: string
    secondary: string
    background: string
    text: string
    accent: string
  }
  layout?: "grid" | "list"
}

export interface IPortalAnalytics {
  pageViews: number
  linkClicks: Array<{ linkId: string; count: number }>
}

// Link schema
const LinkSchema = new Schema<ILink>({
  title: { type: String, required: true },
  url: { type: String, required: true },
  description: { type: String },
  icon: { type: String },
})

const BlockSchema = new Schema<IBlock>(
  {
    id: { type: String, required: true, trim: true },
    type: {
      type: String,
      required: true,
      enum: ["link", "text", "image", "sticker", "embed", "divider", "header"],
    },
    order: { type: Number, required: true, min: 0 },
    content: { type: Schema.Types.Mixed, required: true },
    style: { type: Schema.Types.Mixed, required: false },
  },
  { _id: false },
)

const PortalThemeSchema = new Schema<IPortalTheme>(
  {
    preset: { type: String, required: false },
    colors: {
      primary: { type: String, required: false },
      secondary: { type: String, required: false },
      background: { type: String, required: false },
      text: { type: String, required: false },
      accent: { type: String, required: false },
    },
    layout: { type: String, required: false, enum: ["grid", "list"] },
  },
  { _id: false },
)

const PortalAnalyticsSchema = new Schema<IPortalAnalytics>(
  {
    pageViews: { type: Number, required: true, default: 0, min: 0 },
    linkClicks: {
      type: [
        new Schema(
          {
            linkId: { type: String, required: true },
            count: { type: Number, required: true, min: 0, default: 0 },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
  },
  { _id: false },
)

// Portal interface
export interface IPortal extends Document {
  ownerUserId: string
  username: string
  portalName: string
  description?: string
  slug: string
  isPrivate: boolean
  accessKey?: string
  links: ILink[]
  blocks: IBlock[]
  theme?: IPortalTheme
  analytics: IPortalAnalytics
  lastAccessedAt: Date
  expiresAt: Date
  createdAt: Date
  updatedAt: Date
  compareAccessKey(candidate: string): Promise<boolean>
}

// Portal schema
const PortalSchema = new Schema<IPortal>(
  {
    ownerUserId: {
      type: String,
      required: false,
      default: "",
      index: true,
      trim: true,
    },
    username: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: [/^[a-z0-9_-]+$/, "Username can only contain lowercase letters, numbers, underscores and hyphens"],
    },
    portalName: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: [/^[a-z0-9_-]+$/, "Portal name can only contain lowercase letters, numbers, underscores and hyphens"],
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    isPrivate: {
      type: Boolean,
      default: false,
    },
    accessKey: {
      type: String,
      required: function (this: IPortal) {
        return this.isPrivate
      },
    },
    links: [LinkSchema],
    blocks: {
      type: [BlockSchema],
      default: [],
    },
    theme: {
      type: PortalThemeSchema,
      required: false,
    },
    analytics: {
      type: PortalAnalyticsSchema,
      default: () => ({ pageViews: 0, linkClicks: [] }),
    },
    lastAccessedAt: {
      type: Date,
      required: false,
      default: () => new Date(),
      index: true,
    },
    expiresAt: {
      type: Date,
      required: false,
      default: () => {
        const nextExpiry = new Date()
        nextExpiry.setMonth(nextExpiry.getMonth() + 6)
        return nextExpiry
      },
      index: true,
    },
  },
  {
    timestamps: true,
    // Add virtual for id
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: PortalJsonShape) => {
        if (ret._id) {
          ret.id = ret._id.toString()
        }
        delete ret._id
        delete ret.__v
        // Don't expose the access key
        if (ret.isPrivate && ret.accessKey) {
          delete ret.accessKey
        }
      },
    },
  },
)

// Create a compound index on username and portalName
PortalSchema.index({ username: 1, portalName: 1 }, { unique: true })

// Create the slug before saving
PortalSchema.pre("save", function () {
  if (this.isModified("username") || this.isModified("portalName")) {
    this.slug = `${this.username}/${this.portalName}`
  }
})

PortalSchema.pre("save", async function () {
  if (!this.isModified("accessKey") || !this.accessKey) {
    return
  }

  this.accessKey = await bcrypt.hash(this.accessKey, 12)
})

PortalSchema.methods.compareAccessKey = async function (candidate: string) {
  if (!this.accessKey) {
    return false
  }

  if (this.accessKey.startsWith("$2")) {
    return bcrypt.compare(candidate, this.accessKey)
  }

  return candidate === this.accessKey
}

// Use existing model or create a new one
const Portal: Model<IPortal> = mongoose.models.Portal || mongoose.model<IPortal>("Portal", PortalSchema)

export default Portal

