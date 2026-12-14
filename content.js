
(function() {
    const urlPattern = /^https:\/\/www\.studydrive\.net\/[a-z]{2}\/doc\//i;

    // StudyDrive only delivers a preview ("teaser") here, which is often shorter
    // than the document. The button says how many pages the file really has.
    const button = createButton();

    // StudyDrive can switch pages without reloading, and then this script does not
    // run again. So keep checking the address and show or hide the button.
    let currentUrl = null;
    function updateButton() {
        if (window.location.href !== currentUrl) {
            currentUrl = window.location.href;
            button.textContent = 'Vorschau herunterladen';
        }
        if (!urlPattern.test(currentUrl)) {
            button.remove();
        } else if (!button.isConnected) {
            document.body.appendChild(button);
        }
    }
    updateButton();
    setInterval(updateButton, 500);

    button.addEventListener('mouseenter', function() {
        button.style.transform = 'scale(1.1)';
    });

    button.addEventListener('mouseleave', function() {
        button.style.transform = 'scale(1)';
    });

    button.addEventListener('click', async function() {
        button.disabled = true;
        button.textContent = 'Lädt …';
        try {
            const preview = await loadPreview();
            downloadFile(preview.blob, preview.fileName);
            button.textContent = 'Gespeichert: ' + preview.description;
        } catch (error) {
            console.error('[StudyDrive Download]', error);
            button.textContent = 'Fehler: ' + error.message;
        }
        button.disabled = false;
    });

    function createButton() {
        const button = document.createElement('button');
        button.id = 'sd-preview-button';
        button.textContent = 'Vorschau herunterladen';
        const styles = {
            display: 'block',
            visibility: 'visible',
            opacity: '1',
            'background-color': 'green',
            color: 'white',
            padding: '15px',
            border: 'none',
            cursor: 'pointer',
            position: 'fixed',
            bottom: '20px',
            right: '20px',
            'z-index': '2147483647',
            transition: 'transform 0.3s ease-in-out'
        };
        for (const [name, value] of Object.entries(styles)) {
            button.style.setProperty(name, value, 'important');
        }
        return button;
    }

    async function loadPreview() {
        const html = await (await fetchOk(window.location.href)).text();

        const link = readValue(html, 'file_preview');
        if (!link) {
            throw new Error('keine Vorschau gefunden');
        }

        const blob = await (await fetchOk(link)).blob();
        const pages = countPages(await blob.text());
        const total = Number(readValue(html, 'number_of_pages'));
        const complete = pages > 0 && total > 0 && pages >= total;

        let description = 'Vorschau';
        if (complete) {
            description = 'alle ' + total + ' Seiten';
        } else if (pages > 0 && total > 0) {
            description = 'nur ' + pages + ' von ' + total + ' Seiten';
        }

        // The preview is always a PDF, whatever the type of the original file.
        const baseName = (readValue(html, 'filename') || 'document').replace(/\.[a-z0-9]{1,5}$/i, '');
        const fileName = baseName + (complete ? '' : ' (Vorschau)') + '.pdf';

        return { blob, fileName, description };
    }

    async function fetchOk(url) {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error('Server antwortet mit ' + response.status);
        }
        return response;
    }

    // Reads a string or number from the document data embedded in the page.
    function readValue(html, key) {
        const match = new RegExp('"' + key + '":("(?:[^"\\\\]|\\\\.)*"|\\d+)').exec(html);
        return match ? JSON.parse(match[1]) : null;
    }

    function countPages(pdfText) {
        return (pdfText.match(/\/Type\s*\/Page(?![s\w])/g) || []).length;
    }

    function downloadFile(blob, fileName) {
        const link = document.createElement('a');
        link.download = fileName;
        link.href = window.URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
        link.click();
        setTimeout(function() {
            window.URL.revokeObjectURL(link.href);
        }, 10000);
    }
})();
