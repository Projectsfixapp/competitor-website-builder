FROM python:3.12-slim
RUN pip install --no-cache-dir pillow==11.* && useradd -u 1001 -m sammler
COPY sammler.py /sammler.py
USER sammler
CMD ["python3", "-u", "/sammler.py"]
