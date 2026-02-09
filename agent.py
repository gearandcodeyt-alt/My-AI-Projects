
import streamlit as st
import google.generativeai as genai
import os
from PIL import Image
import io

# --- Page Configuration ---
st.set_page_config(
    page_title="Analytical Reasoning Agent",
    page_icon="🧠",
    layout="centered"
)

# --- API Setup ---
# Ensure you have an environment variable named 'API_KEY'
# Or replace with your actual key for testing: genai.configure(api_key="YOUR_KEY")
api_key = os.environ.get("API_KEY")
if not api_key:
    st.error("API_KEY environment variable not found. Please set it to use the agent.")
    st.stop()

genai.configure(api_key=api_key)

# --- System Prompt ---
SYSTEM_INSTRUCTION = """
You are an Expert Analytical Agent. Your primary task is to help the user reason through, 
analyze, and critically evaluate the provided document content.

Guidelines:
1. Analytical Depth: Don't just summarize; look for underlying themes and implications.
2. Reasoning: Explain the 'why' and 'how'. Provide step-by-step reasoning.
3. Critical Thinking: Identify potential biases or logical fallacies.
4. Objectivity: Maintain a neutral but investigative tone.

Always refer specifically to the content provided to ground your analysis.
"""

# --- UI Layout ---
st.title("🧠 Reasoning & Analytical Agent")
st.caption("Upload documents or scan pages for deep critical analysis")

# --- Session State ---
if "messages" not in st.session_state:
    st.session_state.messages = []
if "doc_ref" not in st.session_state:
    st.session_state.doc_ref = None

# --- Sidebar for Document Management ---
with st.sidebar:
    st.header("Document Source")
    source_type = st.radio("Input Mode", ["File Upload", "Camera Scan"])
    
    doc_data = None
    mime_type = None
    
    if source_type == "File Upload":
        uploaded_file = st.file_uploader(
            "Upload Document", 
            type=["pdf", "docx", "xlsx", "txt", "png", "jpg", "jpeg", "webp"]
        )
        if uploaded_file:
            doc_data = uploaded_file.read()
            mime_type = uploaded_file.type
            st.session_state.doc_ref = {"data": doc_data, "mime_type": mime_type}
            st.success(f"Loaded: {uploaded_file.name}")
            
    else:
        cam_image = st.camera_input("Scan Document")
        if cam_image:
            doc_data = cam_image.read()
            mime_type = "image/jpeg"
            st.session_state.doc_ref = {"data": doc_data, "mime_type": mime_type}
            st.success("Scan captured!")

    if st.button("Clear History"):
        st.session_state.messages = []
        st.rerun()

# --- Main Chat Interface ---
for message in st.session_state.messages:
    with st.chat_message(message["role"]):
        st.markdown(message["content"])

if prompt := st.chat_input("What would you like me to analyze?"):
    if not st.session_state.doc_ref:
        st.warning("Please upload or scan a document first.")
    else:
        # User message
        st.session_state.messages.append({"role": "user", "content": prompt})
        with st.chat_message("user"):
            st.markdown(prompt)

        # Agent response
        with st.chat_message("assistant"):
            try:
                model = genai.GenerativeModel(
                    model_name="gemini-1.5-pro",
                    system_instruction=SYSTEM_INSTRUCTION
                )
                
                # Prepare payload
                parts = [
                    {"mime_type": st.session_state.doc_ref["mime_type"], "data": st.session_state.doc_ref["data"]},
                    prompt
                ]
                
                response = model.generate_content(parts)
                
                st.markdown(response.text)
                st.session_state.messages.append({"role": "assistant", "content": response.text})
            except Exception as e:
                st.error(f"Analysis failed: {str(e)}")

st.markdown("---")
st.caption("Powered by Google Gemini & Streamlit")
