import { useEffect, useRef, useState } from "react"
import { ZoomIn, ZoomOut, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"

interface CanvasPosition {
  x: number
  y: number
  zoom: number
}

interface PortalEditorCanvasProps {
  backgroundColor?: string
  onBackgroundColorChange?: (color: string) => void
  children: React.ReactNode
}

const BACKGROUND_COLORS = [
  { name: "White", value: "#ffffff" },
  { name: "Light Gray", value: "#f3f4f6" },
  { name: "Light Blue", value: "#e0f2fe" },
  { name: "Light Green", value: "#dcfce7" },
  { name: "Light Pink", value: "#fce7f3" },
  { name: "Light Orange", value: "#ffedd5" },
  { name: "Light Purple", value: "#f3e8ff" },
  { name: "Dark Gray", value: "#1f2937" },
  { name: "Dark Blue", value: "#0c4a6e" },
]

export function PortalEditorCanvas({
  backgroundColor = "#ffffff",
  onBackgroundColorChange,
  children,
}: PortalEditorCanvasProps) {
  const canvasRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<CanvasPosition>({ x: 0, y: 0, zoom: 1 })
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const [showColorPicker, setShowColorPicker] = useState(false)

  // Persist canvas state to localStorage
  useEffect(() => {
    const saved = localStorage.getItem("portal-editor-canvas")
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        setPosition(parsed)
      } catch (e) {
        // Ignore parse errors
      }
    }
  }, [])

  useEffect(() => {
    localStorage.setItem("portal-editor-canvas", JSON.stringify(position))
  }, [position])

  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("[data-no-drag]")) {
      return
    }
    setIsDragging(true)
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y })
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return
    setPosition((prev) => ({
      ...prev,
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    }))
  }

  const handleMouseUp = () => {
    setIsDragging(false)
  }

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault()
    const zoomSpeed = 0.1
    const newZoom = e.deltaY > 0 ? Math.max(0.3, position.zoom - zoomSpeed) : Math.min(3, position.zoom + zoomSpeed)
    setPosition((prev) => ({
      ...prev,
      zoom: newZoom,
    }))
  }

  const handleZoomIn = () => {
    setPosition((prev) => ({
      ...prev,
      zoom: Math.min(3, prev.zoom + 0.2),
    }))
  }

  const handleZoomOut = () => {
    setPosition((prev) => ({
      ...prev,
      zoom: Math.max(0.3, prev.zoom - 0.2),
    }))
  }

  const handleReset = () => {
    setPosition({ x: 0, y: 0, zoom: 1 })
  }

  return (
    <div className="flex h-full flex-col">
      {/* Toolbar */}
      <div className="flex items-center justify-between border-b bg-white p-4 shadow-sm" data-no-drag>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleZoomOut}
            className="gap-2"
          >
            <ZoomOut className="h-4 w-4" />
            Zoom Out
          </Button>
          <div className="min-w-16 text-center text-sm font-medium">
            {Math.round(position.zoom * 100)}%
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleZoomIn}
            className="gap-2"
          >
            <ZoomIn className="h-4 w-4" />
            Zoom In
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleReset}
            className="gap-2"
          >
            <RotateCcw className="h-4 w-4" />
            Reset
          </Button>
        </div>

        {/* Color Picker */}
        <div className="relative">
          <div
            className="relative"
            data-no-drag
            onMouseDown={(e) => e.stopPropagation()}
          >
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowColorPicker(!showColorPicker)}
              className="gap-2"
            >
              <div
                className="h-4 w-4 rounded border"
                style={{ backgroundColor }}
              />
              Background
            </Button>

            {showColorPicker && (
              <div className="absolute right-0 top-full mt-2 rounded-lg border bg-white p-3 shadow-lg z-50">
                <div className="grid gap-2">
                  {BACKGROUND_COLORS.map((color) => (
                    <button
                      key={color.value}
                      onClick={() => {
                        onBackgroundColorChange?.(color.value)
                        setShowColorPicker(false)
                      }}
                      className="flex items-center gap-2 rounded px-2 py-1 hover:bg-slate-100 transition-colors"
                    >
                      <div
                        className="h-6 w-6 rounded border"
                        style={{ backgroundColor: color.value }}
                      />
                      <span className="text-sm">{color.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Canvas */}
      <div
        ref={canvasRef}
        className="flex-1 cursor-grab overflow-hidden"
        style={{ backgroundColor }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
      >
        <div
          style={{
            transform: `translate(${position.x}px, ${position.y}px) scale(${position.zoom})`,
            transformOrigin: "0 0",
            transition: isDragging ? "none" : "transform 0.1s ease-out",
          }}
          className="pointer-events-none"
        >
          <div className="pointer-events-auto">{children}</div>
        </div>
      </div>
    </div>
  )
}
