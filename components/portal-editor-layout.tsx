import { useState } from "react"
import { PortalEditorCanvas } from "@/components/portal-editor-canvas"
import { ScrollArea } from "@/components/ui/scroll-area"

interface PortalEditorLayoutProps {
  children: React.ReactNode
  preview: React.ReactNode
}

export function PortalEditorLayout({ children, preview }: PortalEditorLayoutProps) {
  const [backgroundColor, setBackgroundColor] = useState("#ffffff")

  return (
    <div className="flex h-screen gap-0">
      {/* Left Panel - Editor Controls */}
      <div className="w-full max-w-md border-r border-slate-200 bg-white">
        <ScrollArea className="h-full">
          <div className="p-6">
            {children}
          </div>
        </ScrollArea>
      </div>

      {/* Right Panel - Canvas Preview */}
      <div className="flex-1">
        <PortalEditorCanvas
          backgroundColor={backgroundColor}
          onBackgroundColorChange={setBackgroundColor}
        >
          {preview}
        </PortalEditorCanvas>
      </div>
    </div>
  )
}
