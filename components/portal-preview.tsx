import { IPortal, ILink } from "@/types/Portal"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

interface PortalPreviewProps {
  portal: Partial<IPortal> & {
    ownerName?: string
    ownerPicture?: string
  }
}

export function PortalPreview({ portal }: PortalPreviewProps) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      {/* Header */}
      <div className="mb-8 text-center">
        <div className="mb-4 flex justify-center">
          <Avatar className="h-24 w-24 border-4 border-white shadow-lg">
            <AvatarImage src={portal.ownerPicture} alt={portal.ownerName} />
            <AvatarFallback className="bg-gradient-to-br from-cyan-400 to-blue-500 text-white text-xl font-bold">
              {portal.ownerName
                ?.split(" ")
                .map((n) => n[0])
                .join("")
                .toUpperCase() || "?"}
            </AvatarFallback>
          </Avatar>
        </div>
        <h1 className="text-4xl font-bold">{portal.portalName || "Portal Name"}</h1>
        <p className="mt-2 text-lg text-slate-600">@{portal.username || "username"}</p>
        {portal.isPrivate && (
          <div className="mt-2 inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
            🔒 Private Portal
          </div>
        )}
      </div>

      {/* Links */}
      {portal.links && portal.links.length > 0 && (
        <div className="space-y-3">
          {portal.links.map((link: ILink) => (
            <a
              key={link.url}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-xl border border-slate-200 bg-white p-4 transition-all hover:border-cyan-300 hover:shadow-md active:scale-95"
            >
              <div className="flex items-center gap-3">
                {link.icon && <span className="text-2xl">{link.icon}</span>}
                <div className="flex-1">
                  <h3 className="font-semibold text-slate-900">{link.title}</h3>
                  {link.description && (
                    <p className="text-xs text-slate-500">{link.description}</p>
                  )}
                </div>
              </div>
            </a>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!portal.links || portal.links.length === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 py-12 text-center">
          <p className="text-slate-500">No links added yet</p>
        </div>
      )}
    </div>
  )
}
