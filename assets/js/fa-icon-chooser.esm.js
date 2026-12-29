import 'https://cdn.jsdelivr.net/npm/@fortawesome/fa-icon-chooser@0.11.0/dist/fa-icon-chooser/fa-icon-chooser.esm.js';

(function ($) {
  // Font Awesome API endpoint for GraphQL
  const API_URL = 'https://api.fontawesome.com';

  let iconSets = [];
  let previewEl = null;
  let inputEl = null;
  let container = null;

  // The chooser element is recreated on every open, losing its own caches.
  // Keep responses (and in-flight requests) for the page so reopening is instant.
  const cache = new Map();

  // The chooser only includes SVG data (and thus the unicode) when the kit permits
  // embedding, so remember unicodes from the API responses as a fallback.
  const unicodes = new Map();

  function rememberUnicodes(node) {
    if (Array.isArray(node)) {
      node.forEach(rememberUnicodes);
    } else if (node && typeof node === 'object') {
      // Icons carry unicodeHex; kit uploads in the kit metadata only carry a numeric unicode.
      const hex = node.unicodeHex || (typeof node.unicode === 'number' ? node.unicode.toString(16) : '');
      if (node.name && hex) {
        unicodes.set(node.name, hex);
      }
      Object.values(node).forEach(rememberUnicodes);
    }
  }

  function cached(key, load) {
    if (!cache.has(key)) {
      cache.set(key, load().catch(error => {
        cache.delete(key);
        throw error;
      }));
    }
    return cache.get(key);
  }

  function getUrlText(url) {
    return cached(url, () => fetch(url).then(response => {
      if (response.ok) {
        return response.text();
      } else {
        throw new Error('Bad query for url: ' + url);
      }
    }));
  }

  function handleQuery(query, variables) {
    const cleanedQuery = query.replace(/\s+/g, ' ');
    return cached(cleanedQuery + JSON.stringify(variables || {}), () => sendQuery(cleanedQuery, variables));
  }

  async function sendQuery(cleanedQuery, variables) {

    const formData = new FormData();
    formData.append('action', 'acffa_fa_query');
    formData.append('query', cleanedQuery);
    formData.append('variables', JSON.stringify(variables || {}));
    formData.append('nonce', ACFFA.nonce);

    const res = await fetch(ACFFA.ajax_url, {
      method: 'POST',
      body: formData,
    });

    if (!res.ok) {
      throw new Error('Font Awesome API request failed');
    }

    const data = await res.json();

    if (!data.success) {
      throw new Error('Font Awesome API request was not successful');
    }

    const payload = data.data || {};
    if (payload.errors) {
      console.error('Font Awesome API errors:', payload.errors);
      throw new Error('Font Awesome API returned errors');
    }

    rememberUnicodes(payload);
    return payload;
  }

  function includeFamilyStyle(familyStyle) {
    if (iconSets.length === 0) {
      return true;
    }

    let familyStyleString = familyStyle['family'] + '_' + familyStyle['style'];

    return iconSets.includes(familyStyleString);
  }

  // ACF blocks (v3) listen with addEventListener, which jQuery's trigger() doesn't reach. A native event reaches both.
  function setInputValue(input, value) {
    input.val(value);
    input.each(function () {
      this.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  function handleResult(event) {
    const result = event.detail || {};

    let iconData = {
      family: result.family || '',
      style: result.style || '',
      id: result.iconName || '',
      unicode: result.icon?.[3] || unicodes.get(result.iconName) || '',
    };

    setInputValue(inputEl, JSON.stringify(iconData));

    previewEl.html('');
    if (iconData.style && iconData.id) {
      const i = getPreviewElement(iconData);
      previewEl.append(i);
    }

    // Remove chooser when done (optional)
    const chooser = container.find('fa-icon-chooser');
    if (chooser.length) chooser.remove();

    container.removeClass('open');
  }

  function getPreviewElement(iconData) {
    if (!iconData.style || !iconData.id) {
      return null;
    }
    const i = document.createElement('i');
    let classes = [];
    classes.push('fa-' + iconData.family);
    classes.push('fa-' + iconData.style);
    classes.push('fa-' + iconData.id);
    i.className = classes.join(' ');
    return i;
  }

  function openIconChooser(show = true) {
    // Remove existing chooser
    let existing = container.find('fa-icon-chooser');
    if (existing.length) existing.remove();

    const el = document.createElement('fa-icon-chooser');

    // Attach required callbacks as properties
    el.handleQuery = handleQuery;
    el.getUrlText = getUrlText;
    el.includeFamilyStyle = includeFamilyStyle;

    if (
      (!ACFFA.kit_token && ACFFA.latest_version) ||
      (!ACFFA.has_api_token && ACFFA.latest_version)
    ) {
      el.setAttribute('version', ACFFA.latest_version);
    } else if (ACFFA.kit_token) {
      el.setAttribute('kit-token', ACFFA.kit_token);
    }

    el.addEventListener('finish', handleResult);

    // create empty slot start-view-heading and start-view-detail
    const startViewHeading = document.createElement('div');
    startViewHeading.setAttribute('slot', 'start-view-heading');
    startViewHeading.textContent = '';
    el.appendChild(startViewHeading);
    const startViewDetails = document.createElement('div');
    startViewDetails.setAttribute('slot', 'start-view-detail');
    startViewDetails.textContent = '';
    el.appendChild(startViewDetails);

    // Optional slot content
    const fatalErrorHeading = document.createElement('p');
    fatalErrorHeading.setAttribute('slot', 'fatal-error-heading');
    fatalErrorHeading.textContent = 'Something went wrong';
    el.appendChild(fatalErrorHeading);

    container.find('.chooser-wrapper').append(el);

    if (show) {
      container.addClass('open');
    }
  }

  function insertIconChooserContainer() {
    const containerHtml = `
		<div id="acffa-icon-chooser-container">
        <div class="acffa-icon-chooser-card">
			<div class="title-wrapper">
				<h2>Choose an Icon</h2>
				<button type="button" class="acffa-icon-chooser-close button-link"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640"><!--!Font Awesome Free v7.1.0 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free Copyright 2025 Fonticons, Inc.--><path d="M183.1 137.4C170.6 124.9 150.3 124.9 137.8 137.4C125.3 149.9 125.3 170.2 137.8 182.7L275.2 320L137.9 457.4C125.4 469.9 125.4 490.2 137.9 502.7C150.4 515.2 170.7 515.2 183.2 502.7L320.5 365.3L457.9 502.6C470.4 515.1 490.7 515.1 503.2 502.6C515.7 490.1 515.7 469.8 503.2 457.3L365.8 320L503.1 182.6C515.6 170.1 515.6 149.8 503.1 137.3C490.6 124.8 470.3 124.8 457.8 137.3L320.5 274.7L183.1 137.4z"/></svg></button>
			</div>
			<div class="chooser-wrapper"></div>
        </div>
		</div>
    `;
    $('body').append(containerHtml);

    container = $('#acffa-icon-chooser-container');
  }
  insertIconChooserContainer();

  // Build a hidden chooser once the page has loaded: its startup queries fill the cache, so the first real open is fast too.
  function prefetch() {
    if (document.querySelector('.fa-icon-chooser-open') && !container.hasClass('open')) {
      openIconChooser(false);
    }
  }
  if (document.readyState === 'complete') {
    prefetch();
  } else {
    window.addEventListener('load', prefetch, { once: true });
  }

  // when clicking outside the card or on the close button, close the chooser
  container.on('click', function (e) {
    if ($(e.target).is('#acffa-icon-chooser-container')) {
      container.removeClass('open');
      container.find('fa-icon-chooser').remove();
    }

    if ($(e.target).closest('.acffa-icon-chooser-close').length) {
      container.removeClass('open');
      container.find('fa-icon-chooser').remove();
    }
  });

  function setupFieldActions($el) {
    $el.find('.fa-icon-chooser-open').on('click', function () {
      let wrapper = $(this).closest('.acf-field');
      let iconSetsInput = wrapper.find('input[name="icon_sets"]');

      iconSets = iconSetsInput.val() ? iconSetsInput.val().split(',') : [];
      previewEl = wrapper.find('.icon_preview');
      inputEl = wrapper.find('.acf-input-wrap input');

      openIconChooser();
    });

    $el.find('.fa-icon-clear').on('click', function () {
      let wrapper = $(this).closest('.acf-input');
      let input = wrapper.find('.acf-input-wrap input');
      let preview = wrapper.find('.icon_preview');
      setInputValue(input, '');
      preview.empty();
    });
  }

  function setupEditFieldActions($el) {
    let defaultValueWrapper = $el.find('.acf-field-setting-default_value');

    // if has class acffa-initialized, skip
    if (defaultValueWrapper.hasClass('acffa-initialized')) {
      return;
    }
    defaultValueWrapper.addClass('acffa-initialized');

    let inputWrapper = defaultValueWrapper.find('.acf-input');
    inputWrapper.prepend(
      `<div class="icon_preview"></div><button type="button" class="fa-icon-chooser-open button">Choose icon</button>
      			<button type="button" class="fa-icon-clear" title="Clear icon">
					<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640"><!--!Font Awesome Free v7.2.0 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free Copyright 2026 Fonticons, Inc.-->
						<path d="M183.1 137.4C170.6 124.9 150.3 124.9 137.8 137.4C125.3 149.9 125.3 170.2 137.8 182.7L275.2 320L137.9 457.4C125.4 469.9 125.4 490.2 137.9 502.7C150.4 515.2 170.7 515.2 183.2 502.7L320.5 365.3L457.9 502.6C470.4 515.1 490.7 515.1 503.2 502.6C515.7 490.1 515.7 469.8 503.2 457.3L365.8 320L503.1 182.6C515.6 170.1 515.6 149.8 503.1 137.3C490.6 124.8 470.3 124.8 457.8 137.3L320.5 274.7L183.1 137.4z" />
					</svg>
				</button>`,
    );

    // Initialize preview based on existing value
    let input = inputWrapper.find('input');
    try {
      const iconData = input.val() ? JSON.parse(input.val()) : {};
      const preview = inputWrapper.find('.icon_preview');
      if (iconData.style && iconData.id) {
        preview.append(getPreviewElement(iconData));
      }
    } catch (e) {
      // Invalid JSON, skip preview
    }

    $el.find('.fa-icon-chooser-open').on('click', function () {
      let wrapper = $(this).closest('.acf-input');

      iconSets = [];
      previewEl = wrapper.find('.icon_preview');
      inputEl = wrapper.find('input');

      openIconChooser();
    });

    $el.find('.fa-icon-clear').on('click', function () {
      let wrapper = $(this).closest('.acf-input');
      let input = wrapper.find('input');
      let preview = wrapper.find('.icon_preview');
      setInputValue(input, '');
      preview.empty();
    });
  }

  acf.add_action(
    'ready_field/type=font-awesome append_field/type=font-awesome show_field/type=font-awesome new_field/type=font-awesome',
    function ($el) {
      setupFieldActions($el);
    },
  );

  acf.add_action(
    'open_field/type=font-awesome change_field_type/type=font-awesome',
    function ($el) {
      setupEditFieldActions($el);
    },
  );
})(jQuery);
