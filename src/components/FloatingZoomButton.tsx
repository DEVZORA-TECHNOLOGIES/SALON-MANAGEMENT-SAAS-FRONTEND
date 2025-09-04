import React, { useState, useEffect, useRef } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, Move } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

interface FloatingZoomButtonProps {
  minZoom?: number;
  maxZoom?: number;
  zoomStep?: number;
}

// Function to calculate optimal initial zoom based on screen size
const calculateOptimalZoom = () => {
  const screenWidth = window.innerWidth;
  const screenHeight = window.innerHeight;
  
  // Base optimal widths for different screen sizes
  const optimalWidths = {
    mobile: 375,    // iPhone standard
    tablet: 768,    // iPad standard
    desktop: 1200,  // Desktop standard
    large: 1920     // Large desktop
  };
  
  // Determine device type and calculate zoom
  if (screenWidth <= 480) {
    // Mobile devices - usually need 100% or slightly less
    return Math.min(100, Math.max(85, (optimalWidths.mobile / screenWidth) * 100));
  } else if (screenWidth <= 768) {
    // Small tablets - usually need slight zoom out
    return Math.min(95, Math.max(80, (optimalWidths.tablet / screenWidth) * 100));
  } else if (screenWidth <= 1024) {
    // Medium screens - usually need moderate zoom out
    return Math.min(90, Math.max(75, (optimalWidths.desktop / screenWidth) * 100));
  } else if (screenWidth <= 1440) {
    // Large screens - usually need more zoom out
    return Math.min(85, Math.max(70, (optimalWidths.desktop / screenWidth) * 100));
  } else {
    // Very large screens - need significant zoom out
    return Math.min(80, Math.max(60, (optimalWidths.large / screenWidth) * 100));
  }
};

export default function FloatingZoomButton({
  minZoom = 25,
  maxZoom = 200,
  zoomStep = 10
}: FloatingZoomButtonProps) {
  const [zoom, setZoom] = useState(() => calculateOptimalZoom());
  const [isDragging, setIsDragging] = useState(false);
  const [position, setPosition] = useState({ x: 20, y: 20 });
  const [isExpanded, setIsExpanded] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const buttonRef = useRef<HTMLDivElement>(null);

  // Apply zoom to the entire app
  useEffect(() => {
    const appElement = document.getElementById('root');
    if (appElement) {
      appElement.style.transform = `scale(${zoom / 100})`;
      appElement.style.transformOrigin = 'top left';
      appElement.style.transition = 'transform 0.2s ease-in-out';
    }
  }, [zoom]);

  // Handle window resize to recalculate optimal zoom
  useEffect(() => {
    const handleResize = () => {
      const newOptimalZoom = calculateOptimalZoom();
      setZoom(newOptimalZoom);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Handle mouse down for dragging
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget || (e.target as HTMLElement).closest('[data-drag-handle]')) {
      setIsDragging(true);
      setDragStart({
        x: e.clientX - position.x,
        y: e.clientY - position.y
      });
      e.preventDefault();
    }
  };

  // Handle mouse move for dragging
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        const newX = e.clientX - dragStart.x;
        const newY = e.clientY - dragStart.y;
        
        // Keep button within viewport bounds
        const maxX = window.innerWidth - 200; // Button width
        const maxY = window.innerHeight - 100; // Button height
        
        setPosition({
          x: Math.max(0, Math.min(newX, maxX)),
          y: Math.max(0, Math.min(newY, maxY))
        });
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, dragStart]);

  // Zoom functions
  const zoomIn = () => {
    setZoom(prev => Math.min(prev + zoomStep, maxZoom));
  };

  const zoomOut = () => {
    setZoom(prev => Math.max(prev - zoomStep, minZoom));
  };

  const resetZoom = () => {
    setZoom(100);
  };

  const resetToAutoFit = () => {
    const newOptimalZoom = calculateOptimalZoom();
    setZoom(newOptimalZoom);
  };

  const toggleExpanded = () => {
    setIsExpanded(prev => !prev);
  };

  return (
    <div
      ref={buttonRef}
      className="fixed z-50 select-none"
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
        cursor: isDragging ? 'grabbing' : 'grab'
      }}
      onMouseDown={handleMouseDown}
    >
      <Card className={`bg-gradient-to-br from-primary/90 to-accent/90 backdrop-blur-sm border-2 border-primary/20 shadow-xl transition-all duration-300 ${
        isExpanded ? 'w-64' : 'w-12'
      }`}>
        <CardContent className="p-2">
          {isExpanded ? (
            <div className="space-y-3">
              {/* Header with drag handle */}
              <div 
                className="flex items-center justify-between cursor-grab active:cursor-grabbing"
                data-drag-handle
              >
                <div className="flex items-center gap-2">
                  <Move className="h-4 w-4 text-pure-white" />
                  <div>
                    <span className="text-sm font-semibold text-pure-white">Zoom Control</span>
                    <div className="text-xs text-pure-white/80">Auto-fit enabled</div>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={toggleExpanded}
                  className="h-6 w-6 p-0 text-pure-white hover:bg-white/20"
                >
                  ×
                </Button>
              </div>

              {/* Zoom level display */}
              <div className="text-center">
                <div className="text-2xl font-bold text-pure-white">{zoom}%</div>
                <div className="text-xs text-pure-white/80">Current Zoom</div>
              </div>

              {/* Zoom controls */}
              <div className="flex gap-2">
                <Button
                  onClick={zoomOut}
                  variant="outline"
                  size="sm"
                  className="flex-1 border-white/30 text-pure-white hover:bg-white/20"
                  disabled={zoom <= minZoom}
                >
                  <ZoomOut className="h-4 w-4" />
                </Button>
                <Button
                  onClick={resetZoom}
                  variant="outline"
                  size="sm"
                  className="flex-1 border-white/30 text-pure-white hover:bg-white/20"
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
                <Button
                  onClick={zoomIn}
                  variant="outline"
                  size="sm"
                  className="flex-1 border-white/30 text-pure-white hover:bg-white/20"
                  disabled={zoom >= maxZoom}
                >
                  <ZoomIn className="h-4 w-4" />
                </Button>
              </div>

              {/* Auto-fit button */}
              <Button
                onClick={resetToAutoFit}
                variant="outline"
                size="sm"
                className="w-full border-white/30 text-pure-white hover:bg-white/20"
              >
                <Move className="h-4 w-4 mr-2" />
                Auto-Fit to Screen
              </Button>

              {/* Zoom slider */}
              <div className="space-y-2">
                <input
                  type="range"
                  min={minZoom}
                  max={maxZoom}
                  step={zoomStep}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-full h-2 bg-white/20 rounded-lg appearance-none cursor-pointer slider"
                  style={{
                    background: `linear-gradient(to right, #FDEDDE 0%, #FDEDDE ${((zoom - minZoom) / (maxZoom - minZoom)) * 100}%, rgba(255,255,255,0.2) ${((zoom - minZoom) / (maxZoom - minZoom)) * 100}%, rgba(255,255,255,0.2) 100%)`
                  }}
                />
                <div className="flex justify-between text-xs text-pure-white/80">
                  <span>{minZoom}%</span>
                  <span>{maxZoom}%</span>
                </div>
              </div>

              {/* Quick zoom presets */}
              <div className="grid grid-cols-3 gap-1">
                {[50, 75, 100, 125, 150, 200].map((preset) => (
                  <Button
                    key={preset}
                    onClick={() => setZoom(preset)}
                    variant={zoom === preset ? "default" : "outline"}
                    size="sm"
                    className={`text-xs h-8 ${
                      zoom === preset 
                        ? "bg-white text-primary" 
                        : "border-white/30 text-pure-white hover:bg-white/20"
                    }`}
                  >
                    {preset}%
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center">
              <Button
                onClick={toggleExpanded}
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0 text-pure-white hover:bg-white/20"
                title={`Zoom: ${zoom}%`}
              >
                <ZoomIn className="h-4 w-4" />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <style jsx>{`
        .slider::-webkit-slider-thumb {
          appearance: none;
          height: 16px;
          width: 16px;
          border-radius: 50%;
          background: #FDEDDE;
          cursor: pointer;
          border: 2px solid #3A2719;
          box-shadow: 0 2px 4px rgba(0,0,0,0.2);
        }

        .slider::-moz-range-thumb {
          height: 16px;
          width: 16px;
          border-radius: 50%;
          background: #FDEDDE;
          cursor: pointer;
          border: 2px solid #3A2719;
          box-shadow: 0 2px 4px rgba(0,0,0,0.2);
        }
      `}</style>
    </div>
  );
}
