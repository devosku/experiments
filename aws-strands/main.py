"""Main entry point for the web page summarization agent using strands and local Ollama."""

import logging
import os

from dotenv import load_dotenv

from strands import Agent
from strands.models.ollama import OllamaModel

from use_browser import use_browser


# Load environment variables from .env file
load_dotenv()

logger = logging.getLogger(__name__)
logging.getLogger("strands").setLevel(logging.INFO)
logging.basicConfig(format="%(levelname)s | %(name)s | %(message)s", handlers=[logging.StreamHandler()])


crawler_agent_system_prompt = """
You are a web crawler agent.
You have access to a web browser tool that allows you to navigate to web pages and interact with them.
Use the use_browser tool to visit web pages, click on elements, and extract information as needed.
"""

ollama_model = OllamaModel(
    model_id=os.environ.get("OLLAMA_MODEL", "qwen3:30b"),
    host=os.environ.get("OLLAMA_URL", "http://localhost:11434"),
    stream=False,
)

crawler_agent = Agent(
    model=ollama_model,
    name="CrawlerAgent",
    description="Agent that crawls web pages.",
    tools=[use_browser],
    system_prompt=crawler_agent_system_prompt,
)


def main() -> None:
    """Run the agent."""
    answer = crawler_agent("""
        1. Navigate to https://yle.fi.
        2. Close the cookie consent banner by clicking a button that has the text "Hyväksy kaikki".
        3. Get the most read articles on the front page.
        4. Summarize the titles of the articles in Finnish.
        """)
    print(answer)


if __name__ == "__main__":
    main()
