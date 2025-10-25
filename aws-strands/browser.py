import threading
from typing import Self

from playwright.sync_api import sync_playwright

from strands import tool


class Browser:
    """A simple browser tool using Playwright."""

    _instance = None
    _lock = threading.Lock()

    def __new__(cls) -> Self:
        """Ensure only one browser instance exists (singleton pattern)."""
        if cls._instance is None:
            with cls._lock:
                if cls._instance is None:
                    cls._instance = super().__new__(cls)
                    cls._instance.initialized = False
        return cls._instance

    def __init__(self) -> None:
        """Initialize the browser."""
        if not hasattr(self, "initialized") or not self.initialized:
            self.playwright = None
            self.browser = None
            self.page = None
            self._browser_lock = threading.Lock()
            self.initialized = True

    def _ensure_browser(self) -> None:
        """Ensure browser is initialized in the current thread."""
        with self._browser_lock:
            if self.playwright is None:
                self.playwright = sync_playwright().start()
                self.browser = self.playwright.chromium.launch(headless=False)
                self.page = self.browser.new_page()

    def close(self) -> None:
        """Close the browser."""
        if self.browser:
            self.browser.close()
        if self.playwright:
            self.playwright.stop()

    @tool
    def navigate_to_url(self, url: str) -> str:
        """Navigate the web browser to a URL.

        Args:
            url (str): The URL of the web page to navigate to.

        """
        self._ensure_browser()
        self.page.goto(url)
        self.page.wait_for_load_state("networkidle")
        return "Page loaded successfully"

    @tool
    def get_current_page_content(self) -> str:
        """Retrieve the HTML content of the current page of the web browser."""
        self._ensure_browser()
        return self.page.content()

    @tool
    def click_on_element(self, selector: str) -> str:
        """Click on a specific element in the current page of the web browser.

        Args:
            selector (str): The CSS selector of the element to click on.

        """
        self._ensure_browser()
        self.page.click(selector)
        self.page.wait_for_load_state("networkidle")
        return "Element clicked successfully"
