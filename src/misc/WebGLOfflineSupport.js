/**
 * WebGL Offline Support for SculptGL
 * Ensures WebGL contexts and 3D rendering work reliably in offline scenarios
 */

class WebGLOfflineSupport {
  constructor(gl) {
    this._gl = gl;
    this._contextLostHandler = null;
    this._contextRestoredHandler = null;
    this._isContextLost = false;
    this._cachedTextures = new Map();
    this._cachedBuffers = new Map();
    this._cachedShaders = new Map();
    
    this.init();
  }

  init() {
    if (!this._gl) {
      console.warn('WebGLOfflineSupport: No WebGL context provided');
      return;
    }

    // Setup context loss/restore handlers
    this.setupContextHandlers();
    
    // Setup texture caching for offline use
    this.setupTextureCaching();
    
    // Setup buffer preservation
    this.setupBufferPreservation();
    
    console.log('WebGLOfflineSupport: Initialized for offline 3D rendering');
  }

  setupContextHandlers() {
    const canvas = this._gl.canvas;
    
    this._contextLostHandler = (event) => {
      console.warn('WebGL context lost - attempting recovery...');
      event.preventDefault();
      this._isContextLost = true;
      this.handleContextLoss();
    };
    
    this._contextRestoredHandler = (event) => {
      console.log('WebGL context restored');
      this._isContextLost = false;
      this.handleContextRestore();
    };
    
    canvas.addEventListener('webglcontextlost', this._contextLostHandler, false);
    canvas.addEventListener('webglcontextrestored', this._contextRestoredHandler, false);
  }

  handleContextLoss() {
    // Notify the application about context loss
    if (window.SculptGL && window.SculptGL.onWebGLContextLost) {
      window.SculptGL.onWebGLContextLost();
    }
    
    // Show user notification
    this.showContextLossNotification();
  }

  handleContextRestore() {
    // Restore cached resources
    this.restoreCachedResources();
    
    // Notify the application about context restoration
    if (window.SculptGL && window.SculptGL.onWebGLContextRestored) {
      window.SculptGL.onWebGLContextRestored();
    }
    
    // Hide context loss notification
    this.hideContextLossNotification();
  }

  showContextLossNotification() {
    const notification = document.createElement('div');
    notification.id = 'webgl-context-lost';
    notification.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: #ff9800;
      color: white;
      padding: 20px;
      border-radius: 10px;
      font-size: 16px;
      font-weight: 500;
      z-index: 15000;
      box-shadow: 0 4px 20px rgba(0,0,0,0.3);
      text-align: center;
      max-width: 400px;
    `;
    notification.innerHTML = `
      <h3 style="margin-top: 0;">⚠️ 3D Context Lost</h3>
      <p>The 3D rendering context was lost. This can happen when:</p>
      <ul style="text-align: left; margin: 10px 0;">
        <li>GPU driver issues</li>
        <li>Browser tab becomes inactive</li>
        <li>System memory pressure</li>
      </ul>
      <p><strong>Attempting automatic recovery...</strong></p>
      <div style="margin-top: 15px;">
        <button onclick="location.reload()" style="background: white; color: #ff9800; border: none; padding: 8px 16px; border-radius: 5px; cursor: pointer;">
          Reload Page
        </button>
      </div>
    `;
    
    document.body.appendChild(notification);
  }

  hideContextLossNotification() {
    const notification = document.getElementById('webgl-context-lost');
    if (notification) {
      notification.remove();
    }
  }

  setupTextureCaching() {
    // Override texture creation to cache texture data
    const originalTexImage2D = this._gl.texImage2D.bind(this._gl);
    const self = this;
    
    this._gl.texImage2D = function(...args) {
      // Cache texture data for offline restoration
      if (args.length >= 6) {
        const texture = self._gl.getParameter(self._gl.TEXTURE_BINDING_2D);
        if (texture) {
          self._cachedTextures.set(texture, {
            args: args,
            timestamp: Date.now()
          });
        }
      }
      return originalTexImage2D(...args);
    };
  }

  setupBufferPreservation() {
    // Override buffer data methods to preserve data for restoration
    const originalBufferData = this._gl.bufferData.bind(this._gl);
    const self = this;
    
    this._gl.bufferData = function(...args) {
      // Cache buffer data for offline restoration
      if (args.length >= 2) {
        const buffer = self._gl.getParameter(self._gl.ARRAY_BUFFER_BINDING) || 
                      self._gl.getParameter(self._gl.ELEMENT_ARRAY_BUFFER_BINDING);
        if (buffer && args[1]) {
          self._cachedBuffers.set(buffer, {
            target: args[0],
            data: args[1],
            usage: args[2] || self._gl.STATIC_DRAW,
            timestamp: Date.now()
          });
        }
      }
      return originalBufferData(...args);
    };
  }

  restoreCachedResources() {
    console.log('WebGLOfflineSupport: Restoring cached WebGL resources...');
    
    // Restore textures
    for (const [texture, data] of this._cachedTextures) {
      try {
        this._gl.bindTexture(this._gl.TEXTURE_2D, texture);
        this._gl.texImage2D(...data.args);
        console.log('Restored texture:', texture);
      } catch (error) {
        console.error('Failed to restore texture:', error);
      }
    }
    
    // Restore buffers
    for (const [buffer, data] of this._cachedBuffers) {
      try {
        this._gl.bindBuffer(data.target, buffer);
        this._gl.bufferData(data.target, data.data, data.usage);
        console.log('Restored buffer:', buffer);
      } catch (error) {
        console.error('Failed to restore buffer:', error);
      }
    }
    
    console.log('WebGLOfflineSupport: Resource restoration completed');
  }

  // Validate WebGL state for offline rendering
  validateOfflineState() {
    if (!this._gl) {
      return { valid: false, error: 'No WebGL context' };
    }
    
    if (this._isContextLost) {
      return { valid: false, error: 'WebGL context is lost' };
    }
    
    // Check for essential WebGL capabilities
    const requiredExtensions = [
      'OES_element_index_uint',
      'OES_texture_float'
    ];
    
    const missingExtensions = [];
    for (const ext of requiredExtensions) {
      if (!this._gl.getExtension(ext)) {
        missingExtensions.push(ext);
      }
    }
    
    // Check WebGL limits
    const maxTextureSize = this._gl.getParameter(this._gl.MAX_TEXTURE_SIZE);
    const maxVertexAttribs = this._gl.getParameter(this._gl.MAX_VERTEX_ATTRIBS);
    
    if (maxTextureSize < 1024) {
      return { valid: false, error: 'Insufficient texture size support' };
    }
    
    if (maxVertexAttribs < 8) {
      return { valid: false, error: 'Insufficient vertex attribute support' };
    }
    
    return {
      valid: true,
      info: {
        maxTextureSize,
        maxVertexAttribs,
        missingExtensions,
        vendor: this._gl.getParameter(this._gl.VENDOR),
        renderer: this._gl.getParameter(this._gl.RENDERER)
      }
    };
  }

  // Optimize for offline performance
  optimizeForOffline() {
    if (!this._gl) return;
    
    // Reduce precision for better compatibility
    this._gl.getExtension('OES_standard_derivatives');
    
    // Enable conservative settings
    this._gl.pixelStorei(this._gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    this._gl.pixelStorei(this._gl.UNPACK_FLIP_Y_WEBGL, false);
    
    // Set conservative viewport
    const canvas = this._gl.canvas;
    this._gl.viewport(0, 0, canvas.width, canvas.height);
    
    console.log('WebGLOfflineSupport: Optimized for offline rendering');
  }

  // Preload essential shaders for offline use
  preloadOfflineShaders(shaderSources) {
    if (!this._gl || !shaderSources) return;
    
    for (const [name, source] of Object.entries(shaderSources)) {
      try {
        const vertexShader = this.compileShader(source.vertex, this._gl.VERTEX_SHADER);
        const fragmentShader = this.compileShader(source.fragment, this._gl.FRAGMENT_SHADER);
        
        if (vertexShader && fragmentShader) {
          const program = this._gl.createProgram();
          this._gl.attachShader(program, vertexShader);
          this._gl.attachShader(program, fragmentShader);
          this._gl.linkProgram(program);
          
          if (this._gl.getProgramParameter(program, this._gl.LINK_STATUS)) {
            this._cachedShaders.set(name, program);
            console.log('Preloaded shader for offline use:', name);
          } else {
            console.error('Failed to link shader:', name, this._gl.getProgramInfoLog(program));
          }
        }
      } catch (error) {
        console.error('Failed to preload shader:', name, error);
      }
    }
  }

  compileShader(source, type) {
    const shader = this._gl.createShader(type);
    this._gl.shaderSource(shader, source);
    this._gl.compileShader(shader);
    
    if (!this._gl.getShaderParameter(shader, this._gl.COMPILE_STATUS)) {
      console.error('Shader compilation error:', this._gl.getShaderInfoLog(shader));
      this._gl.deleteShader(shader);
      return null;
    }
    
    return shader;
  }

  // Get cached shader program
  getCachedShader(name) {
    return this._cachedShaders.get(name);
  }

  // Check if WebGL is available offline
  static isWebGLAvailableOffline() {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      return !!gl;
    } catch (error) {
      return false;
    }
  }

  // Cleanup
  destroy() {
    if (this._gl && this._gl.canvas) {
      this._gl.canvas.removeEventListener('webglcontextlost', this._contextLostHandler);
      this._gl.canvas.removeEventListener('webglcontextrestored', this._contextRestoredHandler);
    }
    
    this._cachedTextures.clear();
    this._cachedBuffers.clear();
    this._cachedShaders.clear();
    
    this.hideContextLossNotification();
  }

  // Get offline status
  isContextLost() {
    return this._isContextLost;
  }

  // Get cache statistics
  getCacheStats() {
    return {
      textures: this._cachedTextures.size,
      buffers: this._cachedBuffers.size,
      shaders: this._cachedShaders.size
    };
  }
}

export default WebGLOfflineSupport;
