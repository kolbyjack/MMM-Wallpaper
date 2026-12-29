// MMM-Wallpaper.js

Module.register("MMM-Wallpaper", {
  // Default module config
  defaults: {
    source: "bing",
    updateInterval: 60 * 60 * 1000,
    slideInterval: 5 * 60 * 1000,
    maximumEntries: 10,
    filter: "grayscale(0.5) brightness(0.5)",
    orientation: "auto",
    caption: true,
    crossfade: true,
    kenBurnsEffect: false,
    maxWidth: Number.MAX_SAFE_INTEGER,
    maxHeight: Number.MAX_SAFE_INTEGER,
    nsfw: true,
    size: "cover",
    shuffle: true,
    addCacheBuster: true,
    userPresenceAction: "none",
    fillRegion: true,
    width: "auto",
    height: "auto",
    flickrApiKey: "",
    flickrDataCacheTime: 24 * 60 * 60 * 1000,
    flickrResultsPerPage: 500, // Flickr API is limited to 500 photos per page
    fadeEdges: false,
    videoMuted: true,
    videoLoop: true,
    videoMaxDuration: 2 * 60 * 1000,
    mediaLoadTimeout: 20 * 1000,
  },

  getStyles() {
    return ["MMM-Wallpaper.css"];
  },

  start() {
    const self = this;

    self.loadNextImageTimer = null;
    self.slideTransitionTimer = null;
    self.imageIndex = -1;

    self.wrapper = document.createElement("div");
    self.wrapper.className = "MMM-Wallpaper";

    self.content = document.createElement("div");
    self.wrapper.appendChild(self.content);

    if (self.config.fadeEdges) {
      self.topGradient = document.createElement("div");
      self.topGradient.className = "top-gradient";
      self.content.appendChild(self.topGradient);

      self.bottomGradient = document.createElement("div");
      self.bottomGradient.className = "bottom-gradient";
      self.content.appendChild(self.bottomGradient);
    }

    if (self.config.fillRegion) {
      self.content.className = "content-fill";
    } else {
      self.content.className = "content";
      self.content.style.width = self.config.width;
      self.content.style.height = self.config.height;
    }

    self.currentSlide = null;
    self.nextSlide = null;

    self.getData();
    self.updateTimer = setInterval(() => self.getData(), self.config.updateInterval);
  },

  notificationReceived(notification, payload, sender) {
    const self = this;

    if (notification === "MODULE_DOM_CREATED" && self.config.userPresenceAction === "show") {
      self.hide();
    } else if (notification === "LOAD_NEXT_WALLPAPER") {
      self.loadNextImage();
    } else if (notification === "LOAD_PREVIOUS_WALLPAPER") {
      self.loadPreviousImage();
    } else if (notification === "USER_PRESENCE") {
      if (self.config.userPresenceAction === "show") {
        payload ? self.show() : self.hide();
      } else if (self.config.userPresenceAction === "hide") {
        payload ? self.hide() : self.show();
      }
    } else if (notification === "UPDATE_WALLPAPER_CONFIG") {
      if (payload instanceof String) {
        self.config.source = payload;
      } else {
        Object.assign(self.config, payload);
      }

      clearInterval(self.updateTimer);
      self.getData();
      self.updateTimer = setInterval(() => self.getData(), self.config.updateInterval);
    }
  },

  socketNotificationReceived(notification, payload) {
    const self = this;

    if ((notification === "WALLPAPERS") && self.notificationAppliesToUs(payload)) {
      self.images = payload.images.filter(image => image && image.url).slice(0, self.config.maximumEntries);
      self.imageIndex = self.imageIndex % (self.images.length || 1);

      if (self.currentSlide === null && self.images.length > 0) {
        self.loadNextImage();
      }
    }
  },

  notificationAppliesToUs(payload) {
    const self = this;

    if (payload.orientation !== self.getOrientation()) {
      return false;
    }

    if (payload.source === self.config.source) {
      return true;
    }

    if (Array.isArray(self.config.source)) {
      for (let source of self.config.source) {
        if ((payload.source === source) || ((typeof(source) === "object") && (payload.source === source.source))) {
          return true;
        }
      }
    }

    return false;
  },

  getData() {
    const self = this;
    let config = Object.assign({}, self.config);

    if (Array.isArray(config.source)) {
      config.source = config.source[Math.floor(Math.random() * config.source.length)];
    }

    if ((config.source !== null) && (typeof(config.source) === "object") && (!Array.isArray(config.source))) {
      const source = config.source;
      delete config.source;
      Object.assign(config, source);
    }

    config.orientation = self.getOrientation();
    self.sendSocketNotification("FETCH_WALLPAPERS", config);
  },

  getOrientation() {
    const self = this;

    if (self.config.orientation === "auto") {
      const viewport = self.getViewport();
      return (viewport.width < viewport.height) ? "vertical" : "horizontal";
    }

    return self.config.orientation;
  },

  onImageLoaded(imageData, element) {
    const self = this;

    return () => {
      if (self.nextSlide !== element) {
        return;
      }

      element.wallpaperReady = true;
      const video = element.querySelector("video");
      self.resetLoadImageTimer(video && !video.loop ? self.config.videoMaxDuration : self.config.slideInterval);

      const previousSlide = self.currentSlide;
      if (self.config.kenBurnsEffect && !video) {
        self.applyKenBurns(element);
      }
      element.className = `wallpaper-slide ${self.config.crossfade ? "crossfade-slide" : ""}`;
      element.style.opacity = 1;

      if (previousSlide === null) {
        self.currentSlide = element;
        self.nextSlide = null;
      } else if (self.config.crossfade) {
        const previousVideo = previousSlide.querySelector("video");
        if (previousVideo) previousVideo.pause();
        previousSlide.style.opacity = 0;
        self.slideTransitionTimer = setTimeout(() => self.promoteSlide(previousSlide, element), 1000);
      } else {
        self.promoteSlide(previousSlide, element);
      }
    };
  },

  promoteSlide(previousSlide, nextSlide) {
    const self = this;

    if (self.nextSlide !== nextSlide) {
      return;
    }

    if (previousSlide && previousSlide.parentNode === self.content) {
      self.removeSlide(previousSlide);
    }

    self.currentSlide = nextSlide;
    self.nextSlide = null;
    self.slideTransitionTimer = null;
  },

  applyKenBurns(slide) {
    const image = slide.querySelector(".wallpaper");
    const origins = ["top left", "top right", "bottom left", "bottom right"];
    const origin = origins[Math.floor(Math.random() * origins.length)];
    const duration = Math.min(Math.max(this.config.slideInterval, 1000), 60000);

    image.style.setProperty("--ken-burns-origin", origin);
    image.style.setProperty("--ken-burns-duration", `${duration}ms`);
    image.classList.add("ken-burns-image");
    image.classList.add(Math.random() < 0.5 ? "ken-burns-zoom-in" : "ken-burns-zoom-out");
  },

  removeSlide(slide) {
    const media = slide.querySelector(".wallpaper");
    if (media) {
      media.onload = media.onerror = media.onloadeddata = media.onended = null;
      if (media.tagName === "VIDEO") {
        media.pause();
        media.removeAttribute("src");
        media.load();
      }
    }
    if (slide.parentNode) slide.parentNode.removeChild(slide);
  },

  isVideo(imageData, url) {
    const type = String(imageData.mediaType || imageData.mimeType || imageData.type || "").toLowerCase();
    return type === "video" || type.startsWith("video/") || /\.(mp4|m4v|mov|webm|ogv)(?:[?#]|$)/i.test(url);
  },

  onMediaError(slide) {
    if (this.nextSlide !== slide && this.currentSlide !== slide) return;
    // Keep the last good frame and avoid rapid retry loops for broken playlists.
    this.resetLoadImageTimer(1000);
  },

  createSlide(imageData) {
    const self = this;
    const slide = document.createElement("div");
    slide.className = "wallpaper-slide crossfade-slide";
    slide.style.opacity = 0;

    const url = self.getImageUrl(imageData);
    const isVideo = self.isVideo(imageData, url);
    const media = document.createElement(isVideo ? "video" : "img");
    media.className = "wallpaper";
    media.style.filter = self.config.filter;
    media.style["object-fit"] = self.config.size;
    media.onerror = () => self.onMediaError(slide);
    if (isVideo) {
      media.muted = self.config.videoMuted;
      media.defaultMuted = self.config.videoMuted;
      media.playsInline = true;
      media.setAttribute("playsinline", "");
      media.preload = "auto";
      media.loop = self.config.videoLoop;
      if (imageData.poster) media.poster = imageData.poster;
      let starting = false;
      media.onloadeddata = () => {
        if (self.nextSlide !== slide || starting) return;
        starting = true;
        // Show only a video that actually starts; rejected autoplay must not stall the slideshow.
        Promise.resolve().then(() => {
          if (self.nextSlide === slide) return media.play();
        }).then(() => {
          if (self.nextSlide === slide) self.onImageLoaded(imageData, slide)();
        }).catch(() => self.onMediaError(slide));
      };
      media.onended = () => {
        if (!media.loop && (self.currentSlide === slide || self.nextSlide === slide)) self.loadNextImage();
      };
    } else {
      media.onload = self.onImageLoaded(imageData, slide);
    }
    media.src = url;
    slide.appendChild(media);

    if (self.config.caption && imageData.caption) {
      const caption = document.createElement("div");
      caption.className = "title";
      caption.innerHTML = imageData.caption;
      slide.appendChild(caption);
    }

    return slide;
  },

  getDom() {
    return this.wrapper;
  },

  getViewport() {
    const w = window;
    const e = document.documentElement;
    const g = document.body;

    return {
      width: w.innerWidth || e.clientWidth || g.clientWidth,
      height: w.innerHeight || e.clientHeight || g.clientHeight
    };
  },

  getImageUrl(image) {
    const viewport = this.getViewport();
    let url = image.url;

    if ("variants" in image) {
      for (const i in image.variants) {
        const variant = image.variants[i];

        if (variant.width > this.config.maxWidth || variant.height > this.config.maxHeight) {
          break;
        }

        if (!variant.url) continue;
        url = variant.url;

        if (variant.width >= viewport.width && variant.height >= viewport.height) {
          break;
        }
      }
    }

    return url;
  },

  loadNextImage() {
    if (!this.images || this.images.length === 0) return;
    this.loadImage((this.imageIndex + 1) % this.images.length);
  },

  loadPreviousImage() {
    if (!this.images || this.images.length === 0) return;
    this.loadImage((this.imageIndex - 1 + this.images.length) % this.images.length);
  },

  loadImage(index) {
    const self = this;
    if (!self.images || self.images.length === 0) return;
    self.resetLoadImageTimer(self.config.mediaLoadTimeout);

    if (self.slideTransitionTimer !== null) {
      clearTimeout(self.slideTransitionTimer);
      self.slideTransitionTimer = null;
    }

    if (self.nextSlide !== null) {
      if (self.nextSlide.wallpaperReady) {
        self.promoteSlide(self.currentSlide, self.nextSlide);
      } else {
        self.removeSlide(self.nextSlide);
      }
      self.nextSlide = null;
    }

    self.imageIndex = ((index % self.images.length) + self.images.length) % self.images.length;

    const nextImageData = self.images[self.imageIndex];
    if (nextImageData !== null) {
      self.nextSlide = self.createSlide(nextImageData);
      self.content.insertBefore(self.nextSlide, self.content.firstChild);
    }
  },

  resetLoadImageTimer(delay = this.config.slideInterval) {
    const self = this;
    clearTimeout(self.loadNextImageTimer);
    self.loadNextImageTimer = null;
    if (delay > 0) {
      self.loadNextImageTimer = setTimeout(() => self.loadNextImage(), delay);
    }
  },
});
