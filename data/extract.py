from pptx import Presentation
import sys

def extract_text(ppt_path):
    prs = Presentation(ppt_path)
    text_content = []
    for i, slide in enumerate(prs.slides):
        text_content.append(f"--- Slide {i+1} ---")
        for shape in slide.shapes:
            if not shape.has_text_frame:
                continue
            for paragraph in shape.text_frame.paragraphs:
                for run in paragraph.runs:
                    text_content.append(run.text)
    return '\n'.join(text_content)

if __name__ == '__main__':
    print(extract_text(sys.argv[1]))
