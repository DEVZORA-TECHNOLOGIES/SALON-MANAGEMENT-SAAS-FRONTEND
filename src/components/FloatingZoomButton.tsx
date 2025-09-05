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
  
  // Target optimal width for the app content
  const targetWidth = 1200; // Standard desktop width for the app
  
  // Calculate zoom based on screen width vs target width
  let calculatedZoom = (targetWidth / screenWidth) * 100;
  
  // Apply constraints based on screen size
  if (screenWidth <= 480) {
    // Mobile devices - keep at 100% for touch usability
    calculatedZoom = Math.min(100, Math.max(90, calculatedZoom));
  } else if (screenWidth <= 768) {
    // Small tablets - slight zoom out
    calculatedZoom = Math.min(95, Math.max(80, calculatedZoom));
  } else if (screenWidth <= 1024) {
    // Medium screens - moderate zoom out
    calculatedZoom = Math.min(90, Math.max(75, calculatedZoom));
  } else if (screenWidth <= 1440) {
    // Large screens - more zoom out
    calculatedZoom = Math.min(85, Math.max(70, calculatedZoom));
  } else {
    // Very large screens - significant zoom out
    calculatedZoom = Math.min(80, Math.max(60, calculatedZoom));
  }
  
  // Round to nearest 5 for cleaner values
  return Math.round(calculatedZoom / 5) * 5;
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

  // Apply zoom to the entire app with proper viewport handling
  useEffect(() => {
    const appElement = document.getElementById('root');
    const body = document.body;
    const html = document.documentElement;
    
    if (appElement) {
      // Apply zoom to the root element
      appElement.style.transform = `scale(${zoom / 100})`;
      appElement.style.transformOrigin = 'top left';
      appElement.style.transition = 'transform 0.2s ease-in-out';
      
      // Calculate the scaled dimensions
      const scaledWidth = window.innerWidth * (zoom / 100);
      const scaledHeight = window.innerHeight * (zoom / 100);
      
      // Adjust body and html to prevent white spaces while preserving scrolling
      body.style.width = `${scaledWidth}px`;
      body.style.height = `${scaledHeight}px`;
      body.style.overflow = 'auto'; // Allow scrolling instead of hidden
      body.classList.add('zoomed');
      
      html.style.width = `${scaledWidth}px`;
      html.style.height = `${scaledHeight}px`;
      html.style.overflow = 'auto'; // Allow scrolling instead of hidden
      html.classList.add('zoomed');
      
      // Ensure the viewport is properly sized
      const viewport = document.querySelector('meta[name="viewport"]');
      if (viewport) {
        viewport.setAttribute('content', `width=device-width, initial-scale=${zoom / 100}, user-scalable=no`);
      }
    }
    
    // Cleanup function
    return () => {
      if (appElement) {
        appElement.style.transform = '';
        appElement.style.transformOrigin = '';
        appElement.style.transition = '';
      }
      body.style.width = '';
      body.style.height = '';
      body.style.overflow = '';
      body.classList.remove('zoomed');
      html.style.width = '';
      html.style.height = '';
      html.style.overflow = '';
      html.classList.remove('zoomed');
      
      // Restore viewport meta tag
      const viewport = document.querySelector('meta[name="viewport"]');
      if (viewport) {
        viewport.setAttribute('content', 'width=device-width, initial-scale=1.0, user-scalable=yes');
      }
    };
  }, [zoom]);

  // Handle window resize to recalculate optimal zoom and update viewport
  useEffect(() => {
    const handleResize = () => {
      const newOptimalZoom = calculateOptimalZoom();
      setZoom(newOptimalZoom);
      
      // Update viewport dimensions immediately
      const appElement = document.getElementById('root');
      const body = document.body;
      const html = document.documentElement;
      
      if (appElement) {
        const scaledWidth = window.innerWidth * (newOptimalZoom / 100);
        const scaledHeight = window.innerHeight * (newOptimalZoom / 100);
        
        body.style.width = `${scaledWidth}px`;
        body.style.height = `${scaledHeight}px`;
        body.style.overflow = 'auto';
        
        html.style.width = `${scaledWidth}px`;
        html.style.height = `${scaledHeight}px`;
        html.style.overflow = 'auto';
      }
    };

    // Add debounced resize handler to prevent excessive calculations
    let timeoutId: NodeJS.Timeout;
    const debouncedHandleResize = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(handleResize, 150);
    };

    window.addEventListener('resize', debouncedHandleResize);
    return () => {
      window.removeEventListener('resize', debouncedHandleResize);
      clearTimeout(timeoutId);
    };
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
      className="fixed z-50 select-none zoom-button"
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

      <style>{`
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
