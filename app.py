"""Streamlit wrapper for the Apartment Rental Analytics dashboard.

The dashboard is a React + ECharts app built to one self-contained HTML file
(dashboard.html, data included). Streamlit only serves and frames it.
"""
from pathlib import Path

import streamlit as st
import streamlit.components.v1 as components

st.set_page_config(page_title="Apartment Rental Analytics", page_icon="🏢", layout="wide",
                   initial_sidebar_state="collapsed")

st.markdown("""
<style>
  header[data-testid="stHeader"], footer, #MainMenu { display: none; }
  .block-container, [data-testid="stMainBlockContainer"] { padding: 0 !important; max-width: 100% !important; }
  [data-testid="stAppViewContainer"] { overflow: hidden; }
  [data-testid="stElementContainer"]:has(style) { display: none; }
  [data-testid="stVerticalBlock"] { gap: 0 !important; }
  iframe { display: block; border: 0; height: 100vh !important; width: 100% !important; }
</style>
""", unsafe_allow_html=True)


@st.cache_resource
def dashboard() -> str:
    return (Path(__file__).parent / "dashboard.html").read_text(encoding="utf-8")


components.html(dashboard(), height=900, scrolling=True)
