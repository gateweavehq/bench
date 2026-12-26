import asyncio, os, sys
from browser_use import Agent, Browser, ChatOpenAI
async def main():
    llm = ChatOpenAI(model=os.environ["MODEL"], base_url=os.environ["BASE"], api_key="none", temperature=0)
    browser = Browser("chromium", headless=True, executable_path="/usr/local/bin/chrome")
    h = await Agent(task=sys.argv[1], llm=llm, browser=browser, judge=False).run(max_steps=int(os.environ["STEPS"]))
    print("ANSWER " + str(h.final_result() or "").replace("\n", " "))
asyncio.run(main())
