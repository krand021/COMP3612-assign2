// changed to fetch
// import data from './data/data-minifed.json' with { type: 'json' };

const VIEWIDS = ["homeview", "categoryview", "browseview", "productview", "cartview"];
const FEATURED_IDS = [99,80,95,42];
const FEATURED_CATEGORIES = ['laptops','mens-watches','groceries','fragrances'];
const WEBURL = 'https://dummyjson.com/products?limit=100';
const SHIPPING_RATES = [
    { type: "standard", country: "canada", cost: 10 },
    { type: "express", country: "canada", cost: 25 },
    { type: "priority", country: "canada", cost: 35 },
    { type: "standard", country: "us", cost: 15 },
    { type: "express", country: "us", cost: 25 },
    { type: "priority", country: "us", cost: 50 },
    { type: "standard", country: "int", cost: 20 },
    { type: "express", country: "int", cost: 30 },
    { type: "priority", country: "int", cost: 50 },
];


let cart = loadCart();
let products = [];

document.addEventListener('DOMContentLoaded', () =>{
    //start in home view
    viewChanger("homeview");
    
    //this will call startSite which populates everthing, 'main' function
    fetchInit();

    // using event delegation!
    document.querySelector("body").addEventListener("click", handleNavClick);
    document.querySelector("#productview").addEventListener("click", handleProductViewClick);
    document.querySelector("#cartview").addEventListener("click",handleCartViewClick);
    document.querySelector("#cartview").addEventListener("change",updateSummary);
});

// runs once the product data is ready, saves it and fills every view
function startSite(data){
    // fill the global products array with the data from localstorage or fetch
    products = data.products;
    updateCartCount();
    showFeaturedProducts(products);
    // populate cat view
    showCategories(products, getAllCategories(products), "#categoryGrid");
    //popualte four featured categories views in home view
    showCategories(products, FEATURED_CATEGORIES, "#featuredCategories");
    // initialize browse view
    showCategoryFilters(products);
    setupBrowse();
    updateBrowse();
}

// loads products from localstorage, or fetches and saves them the first time
function fetchInit(){
    // only run if statement is data is not saved in local storage, ie only fetch once
    if( localStorage.getItem("data") === null){
        fetch(WEBURL)
        .then( response => response.json() )
        .then( data => {
                localStorage.setItem("data", JSON.stringify(data));
                startSite(data);
        })
        .catch( error => {
                console.error(error)   
        });
    }
    // else, just start the site with the previously saved data
    else{

        startSite(JSON.parse(localStorage.getItem("data")));
    }
}


// page-wide clicks nav links and product cards, cards appear in home and browse
// Element.closest(): https://developer.mozilla.org/en-US/docs/Web/API/Element/closest
function handleNavClick(e) {
    const clickedCard = e.target.closest(".product-card");
    const clickedLink = e.target.closest("[data-view]");

    if (clickedCard !== null) {
        e.preventDefault();
        handleClickedCard(clickedCard);
    } else if (clickedLink !== null) {
        e.preventDefault();
        handleClickedLink(clickedLink);
    }
}


// nav link clicked, show that view or the about popup
function handleClickedLink(link) {
    const viewName = link.dataset.view;

    if (viewName === "aboutdialog") {
        document.querySelector("#aboutdialog").showModal();
    }

    else if (viewName === "cartview") {
        showCart();
        viewChanger(viewName);
    }

    else if (viewName === "browseview") {

        if (link.dataset.category) {
            selectCategoryFilter(link.dataset.category);
        }
        viewChanger(viewName);
    }
    else {
        viewChanger(viewName);
    }
}

// clicks inside the cart view: remove buttons and checkout
function handleCartViewClick(e) {
    const clickedRemove = e.target.closest(".remove-btn");
    const clickedCheckout = e.target.closest("#checkout");

    if (clickedRemove !== null) {
        handleRemoveItem(clickedRemove);
    }
    else if (clickedCheckout !== null){
        handleCheckout();
    }
}


// removes one product from the cart and redraws it
function handleRemoveItem(clickedRemove){
    const clickedId = Number(clickedRemove.dataset.productId);
    cart = cart.filter(product => product.id !== clickedId);
    saveCart();
    updateCartCount();
    showCart();
}

// empties the cart, shows a toast and goes back home

function handleCheckout(){
    viewChanger("homeview");
    showToast(`Items checked out!`);
    cart = [];
    saveCart();
    updateCartCount();
    showCart();
}

// clicks inside the single product view, specs/reviews tabs and add to cart
function handleProductViewClick(e) {
    const clickedTab = e.target.closest("[data-tab]");
    const clickedAddToCart = e.target.closest("#addToCart");
    if (clickedTab !== null) {
        handleClickedTab(clickedTab);
    } else if (clickedAddToCart !== null) {
        handleAddToCart(clickedAddToCart);
    }
}

// fills the cart table, or shows the empty message and disables checkout
function showCart(){
    const template = document.querySelector("#cartRowTemplate");
    
    document.querySelector("#cartItems").replaceChildren();
    document.querySelector("#emptyCartMsg").classList.toggle('hidden', true);

    document.querySelector("#shippingType").disabled = false;
    document.querySelector("#country").disabled = false;
    document.querySelector("#checkout").disabled = false;
           
    if (cart.length === 0){
        document.querySelector("#emptyCartMsg").classList.toggle('hidden', false);
        document.querySelector("#shippingType").disabled = true;
        document.querySelector("#country").disabled = true;
        document.querySelector("#checkout").disabled = true;
    }
    else{
        for(const item of cart){
            
            const product = products.find(product => product.id === item.id);
            const line = template.content.cloneNode(true);

            line.querySelector(".remove-btn").dataset.productId = product.id;
            line.querySelector(".item-thumbnail").setAttribute("src", product.thumbnail);
            line.querySelector(".item-thumbnail").setAttribute("alt", product.title);
            line.querySelector(".item-title").textContent = product.title;
            line.querySelector(".item-price").textContent = `$${product.price.toFixed(2)}`;
            line.querySelector(".item-quantity").textContent = item.quantity;
            line.querySelector(".item-subtotal").textContent = `$${(product.price *item.quantity).toFixed(2)}`;

            document.querySelector("#cartItems").appendChild(line);
        }
    }
    updateSummary();
}


// works out merchandise, shipping, tax and total for the summary box
function updateSummary(){
    // merch total
    const shippingType = document.querySelector("#shippingType").value;
    const country = document.querySelector("#country").value;

    let merchTotal = 0;
    let shipping;
    let tax = 0;
    let total;

    for(const item of cart){
        const product = products.find(product => product.id === item.id);
        merchTotal += (product.price *item.quantity);
    }

    if(merchTotal === 0 || merchTotal > 500) {
        shipping = 0;
    }
    else{
        //call the shipping price based on the country and type of shipping
        shipping = SHIPPING_RATES.find(rate => rate.country === country && rate.type === shippingType).cost;
        
    }
    if(country === 'canada'){
        tax = 0.05 *merchTotal;
    }

    total = tax + shipping + merchTotal;

    document.querySelector("#merchTotal").textContent = `$${merchTotal.toFixed(2)}`;
    document.querySelector("#shippingTotal").textContent = `$${shipping.toFixed(2)}`;
    document.querySelector("#taxTotal").textContent = `$${tax.toFixed(2)}`;
    document.querySelector("#grandTotal").textContent = `$${total.toFixed(2)}`;
}





// switch between the specs and reviews panels, and move the green underline
function handleClickedTab(clickedTab) {
    const tab = clickedTab.dataset.tab;
    const specs = document.querySelector("#specsPanel");
    const reviews = document.querySelector("#reviewsPanel");
    const specsBtn = document.querySelector('[data-tab="specsPanel"]');
    const reviewsBtn = document.querySelector('[data-tab="reviewsPanel"]');

    if (tab === "specsPanel") {
        specs.classList.toggle("hidden", false);
        reviews.classList.toggle("hidden", true);
        specsBtn.classList.toggle("active", true);
        reviewsBtn.classList.toggle("active", false);
    } else if (tab === "reviewsPanel") {
        specs.classList.toggle("hidden", true);
        reviews.classList.toggle("hidden", false);
        specsBtn.classList.toggle("active", false);
        reviewsBtn.classList.toggle("active", true);
    }
}


// reads the product and quantity from the single product view
function handleAddToCart(clickedAddToCart) {
    const productId = Number(clickedAddToCart.dataset.productId);
    const quantity = Number(document.querySelector("#quantity").value);
    addProductToCart(productId, quantity);
}

// adds a product to the cart, or increases its quantity and saves it

function addProductToCart(productId, quantity) {
    const product = products.find(product => product.id === productId);

    if (!product || !(quantity > 0)) {
        return;
    }
    const itemInCart = cart.find(item => item.id === productId);

    if (itemInCart) {
        itemInCart.quantity += quantity;
    } else {
        cart.push({ id: productId, quantity });
    }

    updateCartCount();
    saveCart();
    showToast(`Added ${quantity} x ${product.title} to cart!`);
}


// shows a message in the corner that fades out after 4 seconds
function showToast(msg){
    const bar = document.querySelector("#toast");
    // used a fade instead of hidden and it looks way better
    // https://tailwindcss.com/docs/animation
    bar.classList.toggle("opacity-0", false);   // fade in
    bar.textContent = msg;
    setTimeout(() => {
        bar.classList.toggle("opacity-0", true);    // fade out    
        },4000);
}

// updates the number beside cart in the header
function updateCartCount(){
    let displayedAmt = 0;
    for(const item of cart){
        displayedAmt += item.quantity;
    }
    document.querySelector("#cart-count").textContent = displayedAmt;
}


// load cart from localstorage, or an empty array if nothing saved yet lab 10
function loadCart() {
    return JSON.parse(localStorage.getItem("cart")) || [];
}

// save the current cart array to localstorage, also lab 10
function saveCart() {
    localStorage.setItem("cart", JSON.stringify(cart));
}


// product card clicked, fill the single product view then show it
function handleClickedCard(card) {
    const cardID = Number(card.dataset.productId);
    const productClicked = products.find(product => product.id === cardID);
    // fill
    showBreadcrumb(productClicked);
    showProductInfo(productClicked);
    showTags(productClicked);
    showSpecs(productClicked);
    showReviews(productClicked);
    // display
    viewChanger("productview");
}

// fills the reviews list for one product
function showReviews(product){
    const reviews = product.reviews;
    const template = document.querySelector("#reviewTemplate");
    const list = document.querySelector("#reviewList");
    
    list.replaceChildren();

    for(const review of reviews){
        const line = template.content.cloneNode(true);

        line.querySelector(".review-rating").textContent = makeStars(review.rating);
        line.querySelector(".review-comment").textContent = review.comment;
        line.querySelector(".review-name").textContent = review.reviewerName;
           // format the date: toLocaleDateString
        // https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date/toLocaleDateString
        line.querySelector(".review-date").textContent = 
                                                        new Date(review.date).toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric" });
    
        list.appendChild(line);
    }
}


// fills the breadcrumb with the product's category and title
function showBreadcrumb(product) {
    document.querySelector("#crumbCategory").textContent = product.category;
    document.querySelector("#crumbTitle").textContent = product.title;
}



// fills the image, title, price, sku, rating, stock and description
function showProductInfo(product) {
    const img = document.querySelector("#singleProdImage");
    img.setAttribute("src", product.images[0]);
    img.setAttribute("alt", product.title);

    document.querySelector("#productTitle").textContent = product.title;
    document.querySelector("#productPrice").textContent = `$${product.price.toFixed(2)}`;
    document.querySelector("#sku").textContent = `SKU: ${product.sku}`;
    document.querySelector("#ratings").textContent = `${makeStars(product.rating)} (${product.rating})`;
    document.querySelector("#prodDesc").textContent = product.description;

    const stockText = document.querySelector("#stock");
    if (product.stock > 0) {
        stockText.textContent = "In stock";
    } else {
        stockText.textContent = "Out of stock";
    }

    // reset quantity back to 1 for each new product
    document.querySelector("#quantity").value = 1;

    document.querySelector("#addToCart").dataset.productId = product.id;

}

// shows the product's tags as small divs
function showTags(product) {
    const tagsBox = document.querySelector("#tags");
    tagsBox.replaceChildren();

    for (const tag of product.tags) {
        const pill = document.createElement("span");
        pill.textContent = tag;
        pill.classList.add("tag-pill");
        tagsBox.appendChild(pill);
    }
}


// fills the weight, dimensions, warranty, shipping and returns
function showSpecs(product) {
    const dim = product.dimensions;
    document.querySelector("#specWeight").textContent = `${product.weight} kg`;
    document.querySelector("#specDimensions").textContent = `${dim.width} × ${dim.height} × ${dim.depth} cm`;
    document.querySelector("#specWarranty").textContent = product.warrantyInformation;
    document.querySelector("#specShipping").textContent = product.shippingInformation;
    document.querySelector("#specReturns").textContent = product.returnPolicy;
}


// turns a rating like 3.6 into stars
function makeStars(rating) {
    const full = Math.round(rating);
    let stars = "";

    // add the filled stars
    for (let i = 0; i < full; i++) {
        stars += "★";
    }
    // fill the rest of the 5 with empty stars
    for (let i = full; i < 5; i++) {
        stars += "☆";
    }

    return stars;
}


// shows the hand-picked featured products on the home view
function showFeaturedProducts(products) {
    const parent = document.querySelector("#featuredProducts");
    parent.replaceChildren();
    const featured = FEATURED_IDS.map(id =>
        products.find(p => p.id === id)
    );

    for (const product of featured) {
        const card = createProductCard(product);
        parent.appendChild(card);
    }
}

// shows one view and hides all the others
function viewChanger(viewId) {
    const keep = VIEWIDS.find(view => view === viewId);
    for (const view of VIEWIDS) {
        if (view === keep) {
            // classList.toggle: https://developer.mozilla.org/en-US/docs/Web/API/DOMTokenList/toggle
            document.querySelector(`#${view}`).classList.toggle('hidden', false);
        } else {
            document.querySelector(`#${view}`).classList.toggle('hidden', true);
        }
    }
}


// returns every unique category in the products
function getAllCategories(products) {
    // As advised from the asg specs
    // https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set
    const categories = new Set();
    for (const product of products) {
        categories.add(product.category);
    }
    return categories;
}

// builds a category card for each category and adds it to the given grid
function showCategories(products, categories, gridId) {
    const template = document.querySelector("#categoryCardTemplate");
    const grid = document.querySelector(gridId);

    for (const category of categories) {
        const product = products.find(p => p.category === category);
        const card = template.content.cloneNode(true);

        const img = card.querySelector("img");
        img.setAttribute("src", product.thumbnail);
        img.setAttribute("alt", category);
        card.querySelector(".category-name").textContent = category;
        card.querySelector("a").dataset.category = category;

        grid.appendChild(card);
    }
}


// browse view: one listener for every filter/sort change, one for every click
function setupBrowse() {
    const browse = document.querySelector("#browseview");
    browse.addEventListener("input", updateBrowse);
    browse.addEventListener("click", handleBrowseClick);
}

// builds a checkbox for each category in the browse filters
function showCategoryFilters(products) {
    const template = document.querySelector("#categoryFilterTemplate");
    const parent = document.querySelector("#categoryFilters");
    const categories = getAllCategories(products);
    parent.replaceChildren();

    for (const category of categories) {
        const clone = template.content.cloneNode(true);
        const input = clone.querySelector("input");
        input.value = category;
        input.id = `cat-${category}`;
        clone.querySelector(".filter-category-name").textContent = category;
        parent.appendChild(clone);
    }
}

// returns the values of every ticked checkbox matching the selector
function getSelectedValues(selector) {
    const checkboxes = document.querySelectorAll(selector);
    const selected = [];

    for (const checkbox of checkboxes) {
        if (checkbox.checked) {
            selected.push(checkbox.value);
        }
    }
    return selected;
}

// returns only the products that match every active filter
function filterProducts(products) {
    const name = document.querySelector("#nameFilter").value.toLowerCase();
    const minPrice = document.querySelector("#minPrice").value;
    const maxPrice = document.querySelector("#maxPrice").value;
    const categories = getSelectedValues("#categoryFilters input");
    const ratings = getSelectedValues("#ratingFilters input");

    // create a new array by filtering by name
    let filtered = products.filter(product =>
        product.title.toLowerCase().includes(name)
    );

    // filter by selected categories
    if (categories.length > 0) {
        filtered = filtered.filter(product =>
            categories.includes(product.category)
        );
    }

    // filter by selected ratings
    if (ratings.length > 0) {
        filtered = filtered.filter(product =>
            ratings.includes(`${Math.round(product.rating)}`)
        );
    }

    // filter by minimum price
    if (minPrice !== "") {
        filtered = filtered.filter(product =>
            product.price > Number(minPrice)
        );
    }

    // filter by maximum price
    if (maxPrice !== "") {
        filtered = filtered.filter(product =>
            product.price < Number(maxPrice)
        );
    }
    return filtered;
}


// sorts the products by whatever the sort dropdown says
function sortProducts(products) {
    const sortBy = document.querySelector("#sortProducts").value;

    if (sortBy === "name") {
        products.sort((a, b) => {
            if (a.title.toLowerCase() < b.title.toLowerCase()) {
                return -1;
            } else if (a.title.toLowerCase() > b.title.toLowerCase()) {
                return 1;
            } else {
                return 0;
            }
        });
    }

    else if (sortBy === "priceAsc") {
        products.sort((a, b) => a.price - b.price);
    }

    else if (sortBy === "priceDesc") {
        products.sort((a, b) => b.price - a.price);
    }

    else if (sortBy === "category") {
        products.sort((a, b) => {
            if (a.category < b.category) {
                return -1;
            } else if (a.category > b.category) {
                return 1;
            } else {
                return 0;
            }
        });
    }

    return products;
}

// builds one product card from the template
function createProductCard(product) {
    const template = document.querySelector("#productCardTemplate");
    const card = template.content.cloneNode(true);
    const img = card.querySelector("img");

    img.setAttribute("src", product.thumbnail);
    img.setAttribute("alt", product.title);

    card.querySelector(".card-category").textContent = product.category;
    card.querySelector(".card-title").textContent = product.title;
    card.querySelector(".card-price").textContent = `$${product.price.toFixed(2)}`;
    card.querySelector(".product-card").dataset.productId = product.id;
    return card;
}

// shows the filtered/sorted products in the browse grid
function showBrowseProducts(products) {
    const template = document.querySelector("#browseCardTemplate");
    const parent = document.querySelector("#browseProducts");
    parent.replaceChildren();

    for (const product of products) {
        const browseCard = template.content.cloneNode(true);

        browseCard.querySelector(".card-slot").appendChild(createProductCard(product));
        browseCard.querySelector(".add-to-cart").dataset.productId = product.id;

        parent.appendChild(browseCard);
    }
}

// filters, sorts and redraws the browse results
function updateBrowse() {
    // get matching products
    const filtered = filterProducts(products);
    const sorted = sortProducts(filtered);

    showBrowseProducts(sorted);

    // update number of results
    document.querySelector("#resultCount").textContent =
        `${sorted.length} products`;

    document.querySelector("#noResults")
        .classList.toggle("hidden", sorted.length !== 0);
    showActiveFilters();
}

// empties every filter, then redraws the results
function removeFilter(chip) {
    const input = document.querySelector(`#${chip.dataset.inputId}`);

    if (input.type === "checkbox") {
        input.checked = false;
    } else {
        input.value = "";
    }
    updateBrowse();
}

// makes one active filter chip, storing which input it clears
function createFilterChip(label, inputId) {
    const template = document.querySelector("#activeFilterTemplate");
    const chip = template.content.cloneNode(true);
    chip.querySelector(".filter-name").textContent = label;
    chip.querySelector(".filter-chip").dataset.inputId = inputId;
    return chip;
}

// shows a chip for every filter currently in use
function showActiveFilters() {
    const parent = document.querySelector("#activeFilters");
    parent.replaceChildren();
    const name = document.querySelector("#nameFilter");
    const minPrice = document.querySelector("#minPrice");
    const maxPrice = document.querySelector("#maxPrice");
    let chipCount = 0;

    if (name.value !== "") {
        parent.appendChild(createFilterChip(`Name: ${name.value}`, "nameFilter"));
        chipCount++;
    }

    for (const category of document.querySelectorAll("#categoryFilters input")) {
        if (category.checked) {
            parent.appendChild(createFilterChip(category.value, category.id));
            chipCount++;
        }
    }

    for (const rating of document.querySelectorAll("#ratingFilters input")) {
        if (rating.checked) {
            parent.appendChild(createFilterChip(makeStars(Number(rating.value)), rating.id));
            chipCount++;
        }
    }

    if (minPrice.value !== "") {
        parent.appendChild(createFilterChip(`Over $${minPrice.value}`, "minPrice"));
        chipCount++;
    }

    if (maxPrice.value !== "") {
        parent.appendChild(createFilterChip(`Under $${maxPrice.value}`, "maxPrice"));
        chipCount++;
    }

    // hide the section if there are no active filters
    document.querySelector("#activeFiltersSection").classList.toggle("hidden", chipCount === 0);
}

// clicks inside the browse view: clear buttons and add to cart
function handleBrowseClick(e) {
    const clickedClear = e.target.closest("#clearFilters, #resetFilters");
    const clickedChip = e.target.closest(".filter-chip");
    const clickedAddToCart = e.target.closest(".add-to-cart");

    if (clickedClear !== null) {
        clearFilters();
    } else if (clickedChip !== null) {
        removeFilter(clickedChip);
    } else if (clickedAddToCart !== null) {
        const productId = Number(clickedAddToCart.dataset.productId);
        addProductToCart(productId, 1);
    }
}

// empties every filter, then redraws the results
function clearFilters() {
    document.querySelector("#nameFilter").value = "";
    document.querySelector("#minPrice").value = "";
    document.querySelector("#maxPrice").value = "";
    const checkboxes = document.querySelectorAll("#categoryFilters input, #ratingFilters input");

    for (const checkbox of checkboxes) {
        checkbox.checked = false;
    }
    updateBrowse();
}

// ticks only the given category, used when a category card is clicked
function selectCategoryFilter(category) {
    const checkboxes = document.querySelectorAll("#categoryFilters input");

    for (const checkbox of checkboxes) {
        checkbox.checked = checkbox.value === category;
    }
    updateBrowse();
}