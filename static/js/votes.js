"use strict";
document.querySelectorAll('.jeers').forEach((form) => {
    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const flareId = form.dataset.id;
        if (!flareId) {
            console.error('Cannot submit a jeer without a flare ID.');
            return;
        }
        const decrementRating = () => {
            const rating = form.querySelector('p');
            if (!rating) {
                return;
            }
            const currentRating = Number.parseInt(rating.textContent ?? '', 10);
            if (Number.isFinite(currentRating)) {
                rating.textContent = String(currentRating - 1);
            }
        };
        try {
            const response = await fetch(`/flares/${encodeURIComponent(flareId)}/jeers`, {
                method: 'PUT'
            });
            if (!response.ok) {
                decrementRating();
                console.error(`Jeer request failed with status ${response.status}.`);
                return;
            }
            console.log('OOHHHHHH--BURN!!!!!!!!');
        }
        catch (error) {
            decrementRating();
            console.error('Jeer request failed:', error);
        }
    });
});
