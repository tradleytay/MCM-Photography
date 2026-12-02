(function () {
    'use strict';

    const selectionKey = 'mcm-parent-order-selection';
    const selection = loadSelection();
    let galleryPhotos = [];
    let activePackages = [];
    let downloadOrders = [];
    let activePhotoIndex = 0;

    function loadSelection() {
        try {
            const value = JSON.parse(window.sessionStorage.getItem(selectionKey) || '{}');
            return {
                photoIds: new Set(Array.isArray(value.photoIds) ? value.photoIds.filter(function (id) {
                    return typeof id === 'string';
                }) : []),
                packageIds: new Set(Array.isArray(value.packageIds) ? value.packageIds.filter(function (id) {
                    return typeof id === 'string';
                }) : [])
            };
        } catch (error) {
            window.sessionStorage.removeItem(selectionKey);
            return { photoIds: new Set(), packageIds: new Set() };
        }
    }

    function saveSelection() {
        window.sessionStorage.setItem(selectionKey, JSON.stringify({
            photoIds: Array.from(selection.photoIds),
            packageIds: Array.from(selection.packageIds)
        }));
    }

    function element(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function money(cents) {
        return new Intl.NumberFormat('en-ZA', {
            style: 'currency',
            currency: 'ZAR',
            minimumFractionDigits: 0,
            maximumFractionDigits: 2
        }).format((Number(cents) || 0) / 100);
    }

    function showNotice(target, message, tone) {
        if (!target) return null;
        let notice = target.querySelector('[data-backend-status]');
        if (!notice) {
            notice = element('div');
            notice.setAttribute('data-backend-status', '');
            notice.setAttribute('role', 'status');
            target.insertBefore(notice, target.firstChild);
        }
        notice.className = 'alert ' + (tone || 'alert-warning') + ' mb-4';
        notice.textContent = message;
        return notice;
    }

    function setFormStatus(form, message, isError) {
        const status = form.querySelector('[data-access-status]');
        if (status) {
            status.textContent = message;
            status.classList.toggle('text-danger', Boolean(isError));
            status.classList.toggle('text-success', Boolean(message) && !isError);
        }
    }

    function setFormDisabled(form, disabled) {
        if (!form) return;
        form.querySelectorAll('input, select, textarea, button').forEach(function (control) {
            control.disabled = disabled;
        });
    }

    function connectAccessForm(form) {
        setFormDisabled(form, false);
        const reference = new URLSearchParams(window.location.search).get('reference');
        if (reference && /^[A-Za-z0-9-]{4,40}$/.test(reference)) {
            form.elements.learnerRef.value = reference.toUpperCase();
            form.elements.pin.focus();
        }
        form.addEventListener('submit', async function (event) {
            event.preventDefault();
            if (!form.reportValidity()) return;

            const submit = form.querySelector('button[type="submit"]');
            submit.disabled = true;
            setFormStatus(form, 'Verifying secure access…', false);
            try {
                await window.MCMBackend.parent.access(form.elements.learnerRef.value.trim(), form.elements.pin.value);
                form.elements.pin.value = '';
                window.location.assign('school-gallery.html');
            } catch (error) {
                form.elements.pin.value = '';
                setFormStatus(form, error.message || 'Unable to verify access. Try again later.', true);
                submit.disabled = false;
            }
        });
    }

    function setLearnerSummary(learner) {
        const name = document.querySelector('[data-learner-name]');
        const school = document.querySelector('[data-gallery-school]');
        const grade = document.querySelector('[data-gallery-grade]');
        if (name) name.textContent = learner.name;
        if (school) school.textContent = learner.school;
        if (grade) grade.textContent = learner.className;
    }

    function openGalleryPhoto(index) {
        const photo = galleryPhotos[index];
        const modalElement = document.getElementById('galleryLightbox');
        const image = document.querySelector('[data-gallery-lightbox-image]');
        if (!photo || !modalElement || !image || !window.bootstrap || !window.bootstrap.Modal) return;

        activePhotoIndex = index;
        image.src = photo.url;
        image.alt = photo.title;
        const modal = window.bootstrap.Modal.getInstance(modalElement) ||
            new window.bootstrap.Modal(modalElement);
        modal.show();
    }

    function appendAccessLink(notice) {
        if (!notice) return;
        const link = document.createElement('a');
        const accessUrl = new URL('school-access.html', window.location.href);
        const reference = new URLSearchParams(window.location.search).get('reference');
        if (reference && /^[A-Za-z0-9-]{4,40}$/.test(reference)) {
            accessUrl.searchParams.set('reference', reference.toUpperCase());
        }
        link.href = accessUrl.href;
        link.textContent = 'Use the learner code and PIN instead';
        notice.append(' ', link);
    }

    function renderPackageCards(container, packages, compact) {
        if (!container) return;
        container.replaceChildren();
        if (!packages.length) {
            container.appendChild(element('p', 'text-muted', 'No active packages are available right now.'));
            return;
        }
        packages.forEach(function (item) {
            const card = element('article', compact ? 'package-card package-card--compact' : 'package-card');
            card.append(
                element('p', 'package-card__eyebrow', 'Saxonsea Primary School 2027'),
                element('h3', '', item.name),
                element('p', 'package-price', money(item.price_cents))
            );
            const inclusions = String(item.description || '').split(/\r?\n/).map(function (line) {
                return line.trim().replace(/^[-•]\s*/, '');
            }).filter(Boolean);
            if (inclusions.length) {
                const list = element('ul', 'package-includes');
                inclusions.forEach(function (description) {
                    list.appendChild(element('li', '', description));
                });
                card.appendChild(list);
            } else {
                card.appendChild(element('p', 'package-description', 'Photography package details will be shared soon.'));
            }
            if (!compact) {
                const label = element('label', 'form-check d-flex align-items-center gap-2');
                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.className = 'form-check-input m-0';
                checkbox.checked = selection.packageIds.has(item.id);
                checkbox.setAttribute('aria-label', 'Add ' + item.name + ' to your order request');
                checkbox.addEventListener('change', function () {
                    if (checkbox.checked && !selection.packageIds.has(item.id) && selection.packageIds.size >= 10) {
                        checkbox.checked = false;
                        showNotice(container.parentElement, 'A request can include up to 10 packages.', 'alert-warning');
                        return;
                    }
                    if (checkbox.checked) selection.packageIds.add(item.id);
                    else selection.packageIds.delete(item.id);
                    saveSelection();
                    renderCart();
                });
                label.append(checkbox, element('span', '', 'Add this package to your request'));
                card.appendChild(label);
            }
            container.appendChild(card);
        });
    }

    function updateSelectionCount() {
        const selected = document.querySelector('[data-selected-count]');
        if (selected) selected.textContent = String(selection.photoIds.size + selection.packageIds.size);
    }

    function renderCart() {
        const cart = document.querySelector('[data-cart-items]');
        const cartSummary = document.querySelector('[data-cart-summary]');
        const storeSummary = document.querySelector('[data-store-summary]');
        const checkoutSummary = document.querySelector('[data-checkout-summary]');
        const selectedPhotos = galleryPhotos.filter(function (photo) {
            return selection.photoIds.has(photo.id);
        });
        const selectedPackages = activePackages.filter(function (item) {
            return selection.packageIds.has(item.id);
        });
        const total = selectedPackages.reduce(function (sum, item) {
            return sum + Number(item.price_cents || 0);
        }, 0);

        if (cart) {
            cart.replaceChildren();
            const selectedItems = selectedPhotos.map(function (item) {
                return { id: item.id, type: 'photo', title: item.title };
            }).concat(selectedPackages.map(function (item) {
                return { id: item.id, type: 'package', title: item.name, price: item.price_cents };
            }));
            if (!selectedItems.length) {
                cart.appendChild(element('p', 'text-muted', 'Choose photos or packages from your gallery to build an order request.'));
            } else {
                selectedItems.forEach(function (item) {
                    const row = element('div', 'cart-item d-flex justify-content-between align-items-center gap-3');
                    const copy = document.createElement('div');
                    copy.append(element('strong', '', item.title), element('small', 'd-block text-muted', item.type === 'photo' ? 'Selected photograph' : 'Package'));
                    row.appendChild(copy);
                    if (item.type === 'package') row.appendChild(element('span', '', money(item.price)));
                    const remove = element('button', 'btn btn-sm btn-outline-secondary', 'Remove');
                    remove.type = 'button';
                    remove.addEventListener('click', function () {
                        (item.type === 'photo' ? selection.photoIds : selection.packageIds).delete(item.id);
                        saveSelection();
                        renderGalleryCards();
                        renderPackageCards(document.querySelector('[data-store-packages]'), activePackages, false);
                        renderCart();
                    });
                    row.appendChild(remove);
                    cart.appendChild(row);
                });
            }
        }

        [cartSummary, storeSummary, checkoutSummary].forEach(function (summary) {
            if (!summary) return;
            summary.replaceChildren(
                element('h3', '', 'Order request summary'),
                element('p', '', selectedPhotos.length + ' photo' + (selectedPhotos.length === 1 ? '' : 's')),
                element('p', '', selectedPackages.length + ' package' + (selectedPackages.length === 1 ? '' : 's')),
                element('p', 'mb-2', 'Package estimate: ' + money(total)),
                element('p', 'small text-muted mb-0', 'No payment is taken online. MCM Photography will confirm the order and payment arrangements.')
            );
            if (summary === cartSummary || summary === storeSummary) {
                const reviewOrder = element('a', 'btn btn-primary w-100 mt-3', 'Review order request');
                reviewOrder.href = 'school-checkout.html';
                summary.appendChild(reviewOrder);
            }
        });
        updateSelectionCount();
    }

    function renderGalleryCards() {
        const root = document.querySelector('[data-learner-gallery]');
        if (!root) return;
        root.replaceChildren();
        const cover = document.querySelector('[data-album-cover]');
        if (!galleryPhotos.length) {
            if (cover) cover.removeAttribute('src');
            root.appendChild(element('p', 'col-12 text-muted', 'There are no published photographs in this gallery yet.'));
            updateSelectionCount();
            return;
        }
        if (cover) {
            cover.src = galleryPhotos[0].url;
            cover.referrerPolicy = 'no-referrer';
        }
        galleryPhotos.forEach(function (photo) {
            const column = element('div', 'sp-photo-grid__item');
            const card = element('article', 'gallery-photo-card');
            const label = element('label', 'gallery-photo-select');
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.className = 'gallery-photo-select__input';
            checkbox.checked = selection.photoIds.has(photo.id);
            checkbox.setAttribute('aria-label', (checkbox.checked ? 'Remove ' : 'Add ') + photo.title +
                (checkbox.checked ? ' from' : ' to') + ' your order selection');
            const heart = element('i', checkbox.checked ? 'bi bi-heart-fill' : 'bi bi-heart');
            heart.setAttribute('aria-hidden', 'true');
            label.classList.toggle('is-selected', checkbox.checked);
            card.classList.toggle('is-selected', checkbox.checked);
            label.append(checkbox, heart, element('span', 'visually-hidden', 'Select photograph for order'));

            const preview = element('button', 'gallery-photo-card__preview');
            preview.type = 'button';
            preview.setAttribute('aria-label', 'View ' + photo.title);
            const image = document.createElement('img');
            image.className = 'gallery-photo-card__image';
            image.src = photo.url;
            image.alt = photo.title;
            image.loading = 'lazy';
            image.referrerPolicy = 'no-referrer';
            preview.appendChild(image);
            preview.addEventListener('click', function () {
                openGalleryPhoto(galleryPhotos.indexOf(photo));
            });
            checkbox.addEventListener('change', function () {
                if (checkbox.checked && !selection.photoIds.has(photo.id) && selection.photoIds.size >= 20) {
                    checkbox.checked = false;
                    showNotice(root.parentElement, 'A request can include up to 20 photographs.', 'alert-warning');
                    return;
                }
                if (checkbox.checked) selection.photoIds.add(photo.id);
                else selection.photoIds.delete(photo.id);
                label.classList.toggle('is-selected', checkbox.checked);
                card.classList.toggle('is-selected', checkbox.checked);
                heart.className = checkbox.checked ? 'bi bi-heart-fill' : 'bi bi-heart';
                checkbox.setAttribute('aria-label', (checkbox.checked ? 'Remove ' : 'Add ') +
                    photo.title + ' ' + (checkbox.checked ? 'from' : 'to') + ' your order selection');
                saveSelection();
                renderCart();
            });
            const meta = element('div', 'gallery-photo-card__footer');
            const title = element('p', 'gallery-photo-card__meta mb-0', photo.title);
            meta.appendChild(title);
            const associatedOrder = downloadOrders.find(function (order) {
                return order.status !== 'cancelled' &&
                    (order.items || []).some(function (item) {
                        return item.item_type === 'photo' && item.photo_id === photo.id;
                    });
            });
            const downloadStatus = element('p', 'gallery-photo-card__download-status', '');
            const request = associatedOrder && (associatedOrder.downloads || []).find(function (item) {
                return item.photo_id === photo.id;
            });
            const downloadButton = element(
                'button',
                'gallery-photo-card__download',
                ''
            );
            downloadButton.type = 'button';
            const downloadIcon = element('i', 'bi bi-download');
            downloadIcon.setAttribute('aria-hidden', 'true');
            downloadButton.appendChild(downloadIcon);
            downloadButton.disabled = !associatedOrder ||
                Boolean(request && request.status === 'approved' && Number(request.download_count) >= 5) ||
                Boolean(request && request.status === 'pending');
            downloadButton.setAttribute('aria-label', !associatedOrder ? 'Submit an order before downloading' :
                (request && request.status === 'approved' ? 'Download original' :
                    (request && request.status === 'pending' ? 'Download approval pending' :
                        (request && request.status === 'rejected' ? 'Request download again' : 'Request download'))));
            downloadButton.title = downloadButton.getAttribute('aria-label');
            if (!associatedOrder) downloadStatus.textContent = 'Submit an order before requesting the original.';
            else if (!request) downloadStatus.textContent = 'Request the original from MCM.';
            if (request && request.status === 'approved' && Number(request.download_count) >= 5) {
                downloadStatus.textContent = 'Download limit reached.';
                downloadButton.setAttribute('aria-label', 'Download limit reached');
                downloadButton.title = 'Download limit reached';
            } else if (request && request.status === 'pending') {
                downloadStatus.textContent = 'Waiting for MCM to review your download request.';
            }
            downloadButton.addEventListener('click', async function () {
                downloadButton.disabled = true;
                try {
                    if (request && request.status === 'approved') {
                        const result = await window.MCMBackend.parent.downloadPhoto(request.id);
                        window.location.assign(result.downloadUrl);
                        return;
                    }
                    const result = await window.MCMBackend.parent.requestPhotoDownload(associatedOrder.id, photo.id);
                    downloadOrders.forEach(function (order) {
                        if (order.id === associatedOrder.id) {
                            order.downloads = order.downloads || [];
                            order.downloads = order.downloads.filter(function (item) { return item.photo_id !== photo.id; });
                            order.downloads.push({
                                id: result.requestId,
                                order_id: order.id,
                                photo_id: photo.id,
                                status: result.status,
                                download_count: result.downloadCount
                            });
                        }
                    });
                    if (result.status === 'approved') {
                        renderGalleryCards();
                    } else {
                        downloadStatus.textContent = result.status === 'pending'
                            ? 'Download request sent. MCM must approve it before the original is available.'
                            : 'Download request status: ' + result.status + '.';
                        downloadButton.setAttribute('aria-label', result.status === 'pending'
                            ? 'Download approval pending'
                            : 'Request download');
                        downloadButton.title = downloadButton.getAttribute('aria-label');
                        downloadButton.disabled = result.status === 'pending';
                    }
                } catch (error) {
                    showNotice(root.parentElement, error.message || 'The download request could not be completed.', 'alert-warning');
                    downloadButton.disabled = false;
                }
            });
            meta.appendChild(downloadButton);
            card.append(label, preview, meta, downloadStatus);
            column.appendChild(card);
            root.appendChild(column);
        });
        updateSelectionCount();
    }

    function switchGalleryTab(tabName) {
        document.querySelectorAll('[data-gallery-tab]').forEach(function (tab) {
            const active = tab.dataset.galleryTab === tabName;
            tab.classList.toggle('is-active', active);
            tab.setAttribute('aria-selected', String(active));
        });
        document.querySelectorAll('[data-gallery-view]').forEach(function (view) {
            const active = view.dataset.galleryView === tabName;
            view.hidden = !active;
            view.style.display = active ? '' : 'none';
            view.classList.toggle('is-active', active);
        });
    }

    async function endParentSession(button) {
        button.disabled = true;
        try {
            await window.MCMBackend.parent.endSession();
            window.location.assign('school-access.html');
        } catch (error) {
            button.disabled = false;
            const notice = showNotice(
                document.querySelector('.sp-gallery-content .container'),
                error.message || 'Unable to end this session.',
                'alert-danger'
            );
            appendAccessLink(notice);
        }
    }

    function connectGallery() {
        const galleryRoot = document.querySelector('[data-learner-gallery]');
        const actions = document.querySelector('[data-gallery-header-actions]');
        if (!galleryRoot) return;

        const header = document.querySelector('.sp-header');
        const albumCover = document.querySelector('.sp-album-cover');
        if (header && albumCover) {
            const updateHeader = function () {
                const opaqueAt = Math.max(24, albumCover.offsetHeight - header.offsetHeight);
                header.classList.toggle('is-scrolled', window.scrollY >= opaqueAt);
            };
            updateHeader();
            window.addEventListener('scroll', updateHeader, { passive: true });
            window.addEventListener('resize', updateHeader);
        }

        if (actions) {
            actions.replaceChildren();
            const menuToggle = document.querySelector('[data-gallery-menu-toggle]');
            const menuBackdrop = document.querySelector('[data-gallery-menu-backdrop]');
            const drawerHeading = element('div', 'sp-gallery-drawer-heading');
            const drawerMark = element('span', 'sp-gallery-drawer-mark');
            const drawerMarkLogo = document.createElement('img');
            drawerMarkLogo.src = '../img/saxonsea%20logo.jpeg';
            drawerMarkLogo.alt = 'Saxonsea Primary School crest';
            drawerMark.appendChild(drawerMarkLogo);
            const drawerBrand = element('div', 'sp-gallery-drawer-brand');
            drawerBrand.append(element('strong', '', 'SAXONSEA'), element('small', '', 'PARENT PORTAL'));
            const closeMenu = element('button', 'sp-gallery-menu-close');
            closeMenu.type = 'button';
            closeMenu.setAttribute('aria-label', 'Close menu');
            const closeMenuIcon = element('i', 'bi bi-x-lg');
            closeMenuIcon.setAttribute('aria-hidden', 'true');
            closeMenu.appendChild(closeMenuIcon);
            drawerHeading.append(drawerMark, drawerBrand, closeMenu);
            const drawerLabel = element('p', 'sp-gallery-drawer-label', 'YOUR ACCOUNT');
            const orderStatus = element('a', 'sp-gallery-header-action', 'Order status');
            orderStatus.href = 'school-order-tracking.html';
            const orderStatusIcon = element('i', 'bi bi-receipt');
            orderStatusIcon.setAttribute('aria-hidden', 'true');
            orderStatus.prepend(orderStatusIcon);
            const signOut = element('button', 'sp-gallery-header-action sp-gallery-header-action--quiet', 'Sign out');
            signOut.type = 'button';
            const signOutIcon = element('i', 'bi bi-box-arrow-right');
            signOutIcon.setAttribute('aria-hidden', 'true');
            signOut.prepend(signOutIcon);
            signOut.addEventListener('click', function () {
                endParentSession(signOut);
            });
            const drawerFooter = element('p', 'sp-gallery-drawer-footer');
            drawerFooter.append(element('span', '', 'Photography services by'), element('strong', '', 'MCM Photography'));
            actions.append(drawerHeading, drawerLabel, orderStatus, signOut, drawerFooter);

            if (menuToggle && menuBackdrop) {
                const closeDrawer = function (restoreFocus) {
                    actions.classList.remove('is-open');
                    menuBackdrop.hidden = true;
                    menuToggle.setAttribute('aria-expanded', 'false');
                    actions.setAttribute('aria-hidden', String(window.innerWidth <= 575.98));
                    document.body.classList.remove('sp-gallery-menu-open');
                    if (restoreFocus) menuToggle.focus();
                };
                const syncDrawerForViewport = function () {
                    if (window.innerWidth > 575.98) closeDrawer(false);
                    else actions.setAttribute('aria-hidden', String(!actions.classList.contains('is-open')));
                };
                menuToggle.addEventListener('click', function () {
                    actions.classList.add('is-open');
                    menuBackdrop.hidden = false;
                    menuToggle.setAttribute('aria-expanded', 'true');
                    actions.setAttribute('aria-hidden', 'false');
                    document.body.classList.add('sp-gallery-menu-open');
                    window.setTimeout(function () {
                        if (actions.classList.contains('is-open')) closeMenu.focus();
                    }, 50);
                });
                closeMenu.addEventListener('click', function () {
                    closeDrawer(true);
                });
                menuBackdrop.addEventListener('click', function () {
                    closeDrawer(true);
                });
                document.addEventListener('keydown', function (event) {
                    if (event.key === 'Escape' && actions.classList.contains('is-open')) {
                        closeDrawer(true);
                    }
                });
                window.addEventListener('resize', syncDrawerForViewport);
                syncDrawerForViewport();
            }
        }
        document.querySelectorAll('[data-gallery-tab]').forEach(function (tab) {
            tab.addEventListener('click', function () {
                switchGalleryTab(tab.dataset.galleryTab);
            });
        });
        document.querySelectorAll('[data-lightbox-nav]').forEach(function (button) {
            button.addEventListener('click', function () {
                const direction = button.dataset.lightboxNav === 'next' ? 1 : -1;
                const nextIndex = (activePhotoIndex + direction + galleryPhotos.length) % galleryPhotos.length;
                openGalleryPhoto(nextIndex);
            });
        });
        const requestedTab = new URLSearchParams(window.location.search).get('tab');
        switchGalleryTab(['gallery', 'store', 'cart'].includes(requestedTab) ? requestedTab : 'gallery');
        setLearnerSummary({ name: 'Loading gallery…', school: 'Loading…', className: 'Loading…' });
        showNotice(galleryRoot.parentElement, 'Loading your private gallery…', 'alert-info');

        Promise.all([
            window.MCMBackend.parent.gallery(),
            window.MCMBackend.getActivePackages(),
            window.MCMBackend.parent.orders()
        ]).then(function (results) {
            const gallery = results[0];
            galleryPhotos = gallery.photos || [];
            activePackages = results[1] || [];
            downloadOrders = results[2].orders || [];
            setLearnerSummary(gallery.learner);
            selection.photoIds.forEach(function (id) {
                if (!galleryPhotos.some(function (photo) { return photo.id === id; })) selection.photoIds.delete(id);
            });
            selection.packageIds.forEach(function (id) {
                if (!activePackages.some(function (item) { return item.id === id; })) selection.packageIds.delete(id);
            });
            saveSelection();
            renderGalleryCards();
            renderPackageCards(document.querySelector('[data-store-packages]'), activePackages, false);
            renderCart();
            showNotice(
                galleryRoot.parentElement,
                galleryPhotos.length
                    ? 'Your private gallery is ready. To select an image, press the heart.'
                    : 'There are no published photographs in this gallery yet.',
                'alert-info'
            );
        }).catch(function (error) {
            window.MCMBackend.parent.clearAccess();
            galleryRoot.replaceChildren();
            setLearnerSummary({ name: 'Access required', school: 'Not loaded', className: 'Not loaded' });
            const notice = showNotice(
                galleryRoot.parentElement,
                error.message || 'Unable to load your gallery.',
                'alert-danger'
            );
            appendAccessLink(notice);
        });
    }

    function renderCheckoutItems(photos, packages) {
        const target = document.querySelector('[data-checkout-items]');
        if (!target) return;
        target.replaceChildren();
        const chosenPhotos = photos.filter(function (photo) { return selection.photoIds.has(photo.id); });
        const chosenPackages = packages.filter(function (item) { return selection.packageIds.has(item.id); });
        const items = chosenPhotos.map(function (item) {
            return item.title + ' — photograph';
        }).concat(chosenPackages.map(function (item) {
            return item.name + ' — ' + money(item.price_cents);
        }));
        if (!items.length) {
            target.appendChild(element('p', 'text-danger', 'No items are selected. Return to the gallery and select a photo or package.'));
            return false;
        }
        const list = element('ul', 'list-group mb-3');
        items.forEach(function (item) {
            list.appendChild(element('li', 'list-group-item', item));
        });
        target.append(element('h2', 'h5', 'Selected items'), list);
        return true;
    }

    function connectCheckout(form) {
        const status = form.querySelector('[data-order-submit-status]');
        const submit = form.querySelector('button[type="submit"]');
        setFormDisabled(form, false);
        submit.disabled = true;
        Promise.all([window.MCMBackend.parent.gallery(), window.MCMBackend.getActivePackages()]).then(function (results) {
            const photos = results[0].photos || [];
            const packages = results[1] || [];
            galleryPhotos = photos;
            activePackages = packages;
            selection.photoIds.forEach(function (id) {
                if (!photos.some(function (photo) { return photo.id === id; })) selection.photoIds.delete(id);
            });
            selection.packageIds.forEach(function (id) {
                if (!packages.some(function (item) { return item.id === id; })) selection.packageIds.delete(id);
            });
            saveSelection();
            if (renderCheckoutItems(photos, packages)) {
                submit.disabled = false;
            }
            renderCart();
        }).catch(function (error) {
            if (status) {
                status.textContent = error.message || 'Your parent session is unavailable. Sign in again to continue.';
                status.classList.add('text-danger');
            }
            appendAccessLink(showNotice(form, 'Parent access is required to submit an order request.', 'alert-danger'));
        });

        form.addEventListener('submit', async function (event) {
            event.preventDefault();
            if (submit.disabled || !form.reportValidity()) return;
            submit.disabled = true;
            if (status) {
                status.textContent = 'Submitting your unpaid order request…';
                status.classList.remove('text-danger', 'text-success');
            }
            try {
                const result = await window.MCMBackend.parent.submitOrder({
                    photoIds: Array.from(selection.photoIds),
                    packageIds: Array.from(selection.packageIds),
                    parentNote: String(form.elements.parentNote.value || '').trim()
                });
                selection.photoIds.clear();
                selection.packageIds.clear();
                saveSelection();
                form.reset();
                renderCart();
                if (status) {
                    status.textContent = 'Request received. Your order reference is ' + result.orderCode +
                        '. No payment has been taken. Track updates from the parent gallery.';
                    status.classList.add('text-success');
                }
                const target = document.querySelector('[data-checkout-items]');
                if (target) target.replaceChildren();
            } catch (error) {
                if (status) {
                    status.textContent = error.message || 'The order request could not be submitted. Please try again.';
                    status.classList.add('text-danger');
                }
                submit.disabled = false;
            }
        });
    }

    function connectOrderTracking() {
        const target = document.querySelector('[data-order-status]');
        if (!target) return;
        target.textContent = 'Loading your order requests…';
        window.MCMBackend.parent.orders().then(function (result) {
            target.replaceChildren();
            const orders = result.orders || [];
            if (!orders.length) {
                target.appendChild(element('p', 'text-muted', 'No order requests have been submitted for this gallery.'));
                return;
            }
            orders.forEach(function (order) {
                const card = element('article', 'teacher-card mb-3');
                card.append(
                    element('h2', 'h5', 'Order ' + order.order_code),
                    element('p', '', 'Status: ' + order.status.replace(/_/g, ' ')),
                    element('p', '', 'Production: ' + order.production_status.replace(/_/g, ' ')),
                    element('p', '', 'Delivery: ' + order.delivery_status.replace(/_/g, ' '))
                );
                const list = element('ul', 'mb-0');
                (order.items || []).forEach(function (item) {
                    list.appendChild(element('li', '', item.title_snapshot));
                });
                card.appendChild(list);
                target.appendChild(card);
            });
        }).catch(function (error) {
            target.replaceChildren(element('p', 'text-danger', error.message || 'Unable to load your order requests.'));
            const link = element('a', 'btn btn-outline-primary mt-2', 'Sign in to parent gallery');
            link.href = 'school-access.html';
            target.appendChild(link);
        });
    }

    function connectMarketingPackages() {
        const container = document.querySelector('[data-package-list]');
        if (!container || !window.MCMBackend || !window.MCMBackend.isReady()) return;
        window.MCMBackend.getActivePackages().then(function (packages) {
            renderPackageCards(container, packages, true);
        }).catch(function (error) {
            showNotice(container.parentElement, error.message || 'Unable to load photography packages.', 'alert-danger');
        });
    }

    function initializePortal() {
        const accessForm = document.querySelector('#parentAccessForm');
        const galleryRoot = document.querySelector('[data-learner-gallery]');
        const checkoutForm = document.querySelector('#checkoutForm');
        const orderStatus = document.querySelector('[data-order-status]');
        if (!accessForm && !galleryRoot && !checkoutForm && !orderStatus) return;

        const configured = window.MCMBackend && window.MCMBackend.isReady();
        const accessPage = document.querySelector('.teacher-card, .school-page-hero .container');
        const configurationMessage = window.MCMBackend
            ? window.MCMBackend.readinessMessage()
            : 'The Supabase client library did not load.';

        if (accessForm) {
            if (!configured) {
                setFormDisabled(accessForm, true);
                showNotice(accessPage, 'Secure parent access is unavailable until the backend is deployed. ' +
                    configurationMessage + ' No learner PINs are stored or checked in the browser.');
            } else {
                showNotice(accessPage, 'Enter the learner reference code and 6–12 digit PIN supplied by the school.', 'alert-info');
                connectAccessForm(accessForm);
            }
        }
        if (galleryRoot) {
            if (!configured) {
                showNotice(accessPage, 'This private gallery is locked. ' + configurationMessage +
                    ' No learner or photograph data is loaded.');
                document.querySelectorAll('.gallery-tabs, [data-gallery-view], [data-gallery-header-actions]').forEach(function (node) {
                    node.hidden = true;
                    node.style.display = 'none';
                });
            } else {
                const shareToken = new URLSearchParams(window.location.hash.slice(1)).get('access');
                if (shareToken) {
                    if (window.location.protocol !== 'file:') {
                        window.history.replaceState(null, document.title, window.location.pathname + window.location.search);
                    }
                    try {
                        window.MCMBackend.parent.useShareLink(shareToken);
                    } catch (error) {
                        window.MCMBackend.parent.clearAccess();
                        const notice = showNotice(galleryRoot.parentElement, error.message, 'alert-danger');
                        appendAccessLink(notice);
                        return;
                    }
                }
                connectGallery();
            }
        }
        if (checkoutForm) {
            if (!configured) {
                setFormDisabled(checkoutForm, true);
                showNotice(accessPage, configurationMessage || 'Order requests are unavailable.', 'alert-danger');
            } else {
                connectCheckout(checkoutForm);
            }
        }
        if (orderStatus) {
            if (!configured) {
                showNotice(accessPage, configurationMessage || 'Order tracking is unavailable.', 'alert-danger');
            } else {
                connectOrderTracking();
            }
        }
    }

    connectMarketingPackages();
    initializePortal();
}());
