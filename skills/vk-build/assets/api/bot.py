import asyncio
import os
from aiogram import Bot, Dispatcher
from aiogram.filters import CommandStart
from aiogram.types import Message, InlineKeyboardButton, InlineKeyboardMarkup, WebAppInfo

dp = Dispatcher()


@dp.message(CommandStart())
async def welcome(message: Message):
    url = os.getenv("MINI_URL")
    keyboard = None
    if url and url.startswith("https://") and message.chat.type == "private":
        button = InlineKeyboardButton(text="Открыть", web_app=WebAppInfo(url=url))
        keyboard = InlineKeyboardMarkup(inline_keyboard=[[button]])
    await message.answer(f"Здравствуйте, {message.from_user.first_name}!", reply_markup=keyboard)


if __name__ == "__main__":
    asyncio.run(dp.start_polling(Bot(os.environ["BOT_TOKEN"])))
