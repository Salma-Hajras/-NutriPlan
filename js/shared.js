/*SidebarController */
class SidebarController {
  constructor() {
    this.sidebar = document.getElementById("sidebar");
    this.overlay = document.getElementById("sidebar-overlay");
    this.mainContent = document.getElementById("main-content");
    this.menuBtn = document.getElementById("header-menu-btn");
    this.closeBtn = document.getElementById("sidebar-close-btn");

    this.init();
  }

  init() {
    if (this.menuBtn) {
      this.menuBtn.addEventListener("click", () => this.handleMenuClick());
    }
    if (this.closeBtn) {
      this.closeBtn.addEventListener("click", () => this.close());
    }
    if (this.overlay) {
      this.overlay.addEventListener("click", () => this.close());
    }
    window.addEventListener("resize", () => this.handleResize());

    this.setActiveLink();
  }

  isMobile() {
    return window.innerWidth < 992;
  }

  handleMenuClick() {
    if (this.isMobile()) {
      this.sidebar.classList.contains("sidebar-open") ? this.close() : this.open();
    } else {
      this.toggleCollapse();
    }
  }

  open() {
    this.sidebar.classList.add("sidebar-open");
    this.sidebar.classList.remove("sidebar-collapsed");
    if (this.overlay) this.overlay.classList.add("show");
  }

  close() {
    this.sidebar.classList.remove("sidebar-open");
    if (this.overlay) this.overlay.classList.remove("show");
  }

  toggleCollapse() {
    this.sidebar.classList.toggle("sidebar-collapsed");
    if (this.mainContent) {
      this.mainContent.classList.toggle("main-collapsed");
    }
  }

  handleResize() {
    if (!this.isMobile()) {
      this.sidebar.classList.remove("sidebar-open");
      if (this.overlay) this.overlay.classList.remove("show");
    }
  }

  setActiveLink() {
    const currentPage = window.location.pathname.split("/").pop() || "index.html";
    document.querySelectorAll(".sidebar-link").forEach(link => {
      link.classList.toggle("active", link.getAttribute("href") === currentPage);
    });
  }
}


/*PageLoader */
class PageLoader {
  constructor(delay = 400) {
    this.loader = document.getElementById("page-loader");
    this.delay = delay;
    this.init();
  }

  init() {
    if (!this.loader) return;
    window.addEventListener("load", () => {
      setTimeout(() => this.hide(), this.delay);
    });
  }

  hide() {
    if (!this.loader) return;
    this.loader.classList.add("fade-out");
    setTimeout(() => this.loader.remove(), 300);
  }
}

/*Init*/
const sidebarController = new SidebarController();
const pageLoader = new PageLoader();