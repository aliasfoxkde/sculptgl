/**
 * Mobile Optimizer for SculptGL PWA
 * Enhances touch controls, responsive design, and mobile-specific UI adaptations
 */

class MobileOptimizer {
  constructor(main) {
    this._main = main;
    this._isMobile = this.detectMobile();
    this._isTablet = this.detectTablet();
    this._touchStartTime = 0;
    this._lastTouchDistance = 0;
    this._gestureStartScale = 1;
    this._isFullscreen = false;
    
    this.init();
  }

  init() {
    if (this._isMobile || this._isTablet) {
      console.log('MobileOptimizer: Initializing mobile optimizations');
      
      // Setup viewport for mobile
      this.setupMobileViewport();
      
      // Enhance touch controls
      this.setupTouchControls();
      
      // Setup mobile UI adaptations
      this.setupMobileUI();
      
      // Setup fullscreen handling
      this.setupFullscreenHandling();
      
      // Setup orientation handling
      this.setupOrientationHandling();
      
      // Optimize performance for mobile
      this.optimizeForMobile();
    }
  }

  detectMobile() {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
           (navigator.maxTouchPoints && navigator.maxTouchPoints > 2);
  }

  detectTablet() {
    return /iPad|Android/i.test(navigator.userAgent) && window.innerWidth >= 768;
  }

  setupMobileViewport() {
    // Ensure proper viewport configuration
    let viewport = document.querySelector('meta[name="viewport"]');
    if (!viewport) {
      viewport = document.createElement('meta');
      viewport.name = 'viewport';
      document.head.appendChild(viewport);
    }
    
    viewport.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';
    
    // Prevent zoom on input focus
    document.addEventListener('touchstart', (e) => {
      if (e.touches.length > 1) {
        e.preventDefault();
      }
    }, { passive: false });
  }

  setupTouchControls() {
    const canvas = this._main.getCanvas();
    if (!canvas) return;

    // Enhanced touch event handling
    canvas.addEventListener('touchstart', this.handleTouchStart.bind(this), { passive: false });
    canvas.addEventListener('touchmove', this.handleTouchMove.bind(this), { passive: false });
    canvas.addEventListener('touchend', this.handleTouchEnd.bind(this), { passive: false });
    
    // Gesture handling
    canvas.addEventListener('gesturestart', this.handleGestureStart.bind(this), { passive: false });
    canvas.addEventListener('gesturechange', this.handleGestureChange.bind(this), { passive: false });
    canvas.addEventListener('gestureend', this.handleGestureEnd.bind(this), { passive: false });
    
    // Prevent default touch behaviors that interfere with sculpting
    canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  }

  handleTouchStart(event) {
    this._touchStartTime = Date.now();
    
    if (event.touches.length === 2) {
      // Two-finger gesture for zoom/rotate
      const touch1 = event.touches[0];
      const touch2 = event.touches[1];
      this._lastTouchDistance = this.getTouchDistance(touch1, touch2);
    }
  }

  handleTouchMove(event) {
    if (event.touches.length === 2) {
      // Handle pinch-to-zoom
      const touch1 = event.touches[0];
      const touch2 = event.touches[1];
      const currentDistance = this.getTouchDistance(touch1, touch2);
      
      if (this._lastTouchDistance > 0) {
        const scale = currentDistance / this._lastTouchDistance;
        this.handlePinchZoom(scale);
      }
      
      this._lastTouchDistance = currentDistance;
    }
  }

  handleTouchEnd(event) {
    const touchDuration = Date.now() - this._touchStartTime;
    
    // Handle tap gestures
    if (touchDuration < 200 && event.changedTouches.length === 1) {
      this.handleTap(event.changedTouches[0]);
    }
    
    this._lastTouchDistance = 0;
  }

  handleGestureStart(event) {
    event.preventDefault();
    this._gestureStartScale = event.scale;
  }

  handleGestureChange(event) {
    event.preventDefault();
    const scale = event.scale / this._gestureStartScale;
    this.handlePinchZoom(scale);
  }

  handleGestureEnd(event) {
    event.preventDefault();
    this._gestureStartScale = 1;
  }

  getTouchDistance(touch1, touch2) {
    const dx = touch1.clientX - touch2.clientX;
    const dy = touch1.clientY - touch2.clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  handlePinchZoom(scale) {
    const camera = this._main.getCamera();
    if (camera) {
      const currentDistance = camera.computeDistance();
      const newDistance = currentDistance / scale;
      camera.setDistance(Math.max(0.1, Math.min(1000, newDistance)));
      this._main.render();
    }
  }

  handleTap(touch) {
    // Convert touch to mouse event for existing sculpting logic
    const rect = this._main.getCanvas().getBoundingClientRect();
    const x = touch.clientX - rect.left;
    const y = touch.clientY - rect.top;
    
    // Simulate mouse event
    const mouseEvent = new MouseEvent('click', {
      clientX: touch.clientX,
      clientY: touch.clientY,
      button: 0
    });
    
    this._main.onMouseDown(mouseEvent);
  }

  setupMobileUI() {
    // Add mobile-specific CSS
    const mobileStyles = document.createElement('style');
    mobileStyles.textContent = `
      @media (max-width: 768px) {
        /* Mobile-optimized UI */
        .gui-container {
          font-size: 16px !important;
          touch-action: manipulation;
        }
        
        .gui-button {
          min-height: 44px !important;
          min-width: 44px !important;
          padding: 12px !important;
        }
        
        .gui-slider {
          height: 44px !important;
        }
        
        .gui-input {
          font-size: 16px !important;
          padding: 12px !important;
        }
        
        /* Fullscreen optimizations */
        body.fullscreen {
          overflow: hidden;
        }
        
        body.fullscreen .gui-container {
          position: fixed;
          z-index: 1000;
        }
        
        /* Touch-friendly spacing */
        .gui-menu {
          padding: 8px !important;
        }
        
        .gui-menu-item {
          margin: 4px 0 !important;
        }
      }
      
      @media (orientation: landscape) and (max-height: 500px) {
        /* Landscape phone optimizations */
        .gui-container {
          font-size: 14px !important;
        }
        
        .gui-button {
          min-height: 36px !important;
          padding: 8px !important;
        }
      }
    `;
    document.head.appendChild(mobileStyles);
    
    // Add mobile-specific UI elements
    this.addMobileControls();
  }

  addMobileControls() {
    // Add fullscreen toggle button
    const fullscreenBtn = document.createElement('button');
    fullscreenBtn.innerHTML = '⛶';
    fullscreenBtn.title = 'Toggle Fullscreen';
    fullscreenBtn.style.cssText = `
      position: fixed;
      top: 10px;
      right: 10px;
      z-index: 10001;
      background: rgba(0,0,0,0.7);
      color: white;
      border: none;
      border-radius: 50%;
      width: 44px;
      height: 44px;
      font-size: 18px;
      cursor: pointer;
      display: ${this._isMobile ? 'block' : 'none'};
    `;
    
    fullscreenBtn.addEventListener('click', this.toggleFullscreen.bind(this));
    document.body.appendChild(fullscreenBtn);
    
    // Add orientation lock button
    if (screen.orientation && screen.orientation.lock) {
      const orientationBtn = document.createElement('button');
      orientationBtn.innerHTML = '↻';
      orientationBtn.title = 'Lock Orientation';
      orientationBtn.style.cssText = `
        position: fixed;
        top: 60px;
        right: 10px;
        z-index: 10001;
        background: rgba(0,0,0,0.7);
        color: white;
        border: none;
        border-radius: 50%;
        width: 44px;
        height: 44px;
        font-size: 18px;
        cursor: pointer;
        display: ${this._isMobile ? 'block' : 'none'};
      `;
      
      orientationBtn.addEventListener('click', this.toggleOrientationLock.bind(this));
      document.body.appendChild(orientationBtn);
    }
  }

  setupFullscreenHandling() {
    // Handle fullscreen changes
    document.addEventListener('fullscreenchange', this.onFullscreenChange.bind(this));
    document.addEventListener('webkitfullscreenchange', this.onFullscreenChange.bind(this));
    document.addEventListener('mozfullscreenchange', this.onFullscreenChange.bind(this));
    document.addEventListener('MSFullscreenChange', this.onFullscreenChange.bind(this));
  }

  toggleFullscreen() {
    if (!this._isFullscreen) {
      this.enterFullscreen();
    } else {
      this.exitFullscreen();
    }
  }

  enterFullscreen() {
    const element = document.documentElement;
    
    if (element.requestFullscreen) {
      element.requestFullscreen();
    } else if (element.webkitRequestFullscreen) {
      element.webkitRequestFullscreen();
    } else if (element.mozRequestFullScreen) {
      element.mozRequestFullScreen();
    } else if (element.msRequestFullscreen) {
      element.msRequestFullscreen();
    }
  }

  exitFullscreen() {
    if (document.exitFullscreen) {
      document.exitFullscreen();
    } else if (document.webkitExitFullscreen) {
      document.webkitExitFullscreen();
    } else if (document.mozCancelFullScreen) {
      document.mozCancelFullScreen();
    } else if (document.msExitFullscreen) {
      document.msExitFullscreen();
    }
  }

  onFullscreenChange() {
    this._isFullscreen = !!(document.fullscreenElement || 
                           document.webkitFullscreenElement || 
                           document.mozFullScreenElement || 
                           document.msFullscreenElement);
    
    document.body.classList.toggle('fullscreen', this._isFullscreen);
    
    // Resize canvas when entering/exiting fullscreen
    setTimeout(() => {
      this._main.onCanvasResize();
    }, 100);
  }

  setupOrientationHandling() {
    window.addEventListener('orientationchange', this.onOrientationChange.bind(this));
    window.addEventListener('resize', this.onResize.bind(this));
  }

  onOrientationChange() {
    // Delay to allow orientation change to complete
    setTimeout(() => {
      this._main.onCanvasResize();
      this.optimizeForOrientation();
    }, 500);
  }

  onResize() {
    // Debounce resize events
    clearTimeout(this._resizeTimeout);
    this._resizeTimeout = setTimeout(() => {
      this._main.onCanvasResize();
    }, 250);
  }

  optimizeForOrientation() {
    const isLandscape = window.innerWidth > window.innerHeight;
    
    if (isLandscape && window.innerHeight < 500) {
      // Compact UI for landscape phones
      document.body.classList.add('landscape-compact');
    } else {
      document.body.classList.remove('landscape-compact');
    }
  }

  toggleOrientationLock() {
    if (screen.orientation && screen.orientation.lock) {
      const currentOrientation = screen.orientation.angle;
      const targetOrientation = currentOrientation === 0 ? 'landscape' : 'portrait';
      
      screen.orientation.lock(targetOrientation).catch(error => {
        console.warn('Could not lock orientation:', error);
      });
    }
  }

  optimizeForMobile() {
    // Reduce quality settings for better performance on mobile
    if (this._main.getGui) {
      const gui = this._main.getGui();
      
      // Set mobile-optimized defaults
      if (gui._ctrlFlatShading) {
        gui._ctrlFlatShading.setValue(true); // Flat shading for better performance
      }
      
      if (gui._ctrlShowWireframe) {
        gui._ctrlShowWireframe.setValue(false); // Disable wireframe
      }
    }
    
    // Optimize WebGL settings for mobile
    const gl = this._main.getGL();
    if (gl) {
      // Use lower precision for mobile
      gl.getExtension('OES_standard_derivatives');
    }
  }

  // Check if device is mobile
  isMobile() {
    return this._isMobile;
  }

  // Check if device is tablet
  isTablet() {
    return this._isTablet;
  }

  // Check if in fullscreen mode
  isFullscreen() {
    return this._isFullscreen;
  }

  // Cleanup
  destroy() {
    window.removeEventListener('orientationchange', this.onOrientationChange.bind(this));
    window.removeEventListener('resize', this.onResize.bind(this));
    document.removeEventListener('fullscreenchange', this.onFullscreenChange.bind(this));
    document.removeEventListener('webkitfullscreenchange', this.onFullscreenChange.bind(this));
    document.removeEventListener('mozfullscreenchange', this.onFullscreenChange.bind(this));
    document.removeEventListener('MSFullscreenChange', this.onFullscreenChange.bind(this));
    
    clearTimeout(this._resizeTimeout);
  }
}

export default MobileOptimizer;
