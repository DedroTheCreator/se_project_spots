// -------------------- Imports --------------------
import Api from "../utils/Api.js";
import logo from "../images/logo.svg";
import avatar from "../images/avatar.jpg";
import pencilIcon from "../images/pencil-light.svg";
import editPencilIcon from "../images/Group-2.svg";
import plusIcon from "../images/Group-26.svg";
import footerLogo from "../images/Footer.svg";
import deleteIcon from "../images/delete-icon.svg";
import deleteHoverIcon from "../images/State=Hover.svg";
import "./index.css";
import {
  enableValidation,
  settings,
  resetFormValidation,
  toggleButtonState,
} from "../scripts/validation.js";

// -------------------- API Setup --------------------
const api = new Api({
  baseUrl: "https://around-api.en.tripleten-services.com/v1",
  headers: {
    authorization: "3b3f0d5d-a027-419d-95a4-6318b37fc656",
    "Content-Type": "application/json",
  },
});

let currentUserId = null;
let cardToDelete = null;

// -------------------- Loading Button Text --------------------
function renderLoading(button, isLoading, defaultText, loadingText) {
  if (!button) return;
  button.textContent = isLoading ? loadingText : defaultText;
}

// -------------------- DOM Elements --------------------
const profileNameEl = document.querySelector(".profile__name");
const profileDescriptionEl = document.querySelector(".profile__description");
const profileAvatar = document.querySelector("#profile-avatar");
const cardsList = document.querySelector(".cards__list");

const editProfileBtn = document.querySelector(".profile__edit-btn");
const editProfileModal = document.querySelector("#edit-profile-modal");
const editProfileCloseBtn = editProfileModal.querySelector(".modal__close-btn");
const editProfileFormEl = document.querySelector("#edit-profile-form");
const editProfileNameInput = document.querySelector("#profile-name-input");
const editProfileDescriptionInput = document.querySelector(
  "#profile-description-input"
);

const newPostBtn = document.querySelector(".profile__new-post-btn");
const newPostModal = document.querySelector("#new-post-modal");
const newPostCloseBtn = newPostModal.querySelector(".modal__close-btn");
const newPostFormEl = document.querySelector("#card-form");
const newPostImageInput = document.querySelector("#card-image-input");
const newPostCaptionInput = document.querySelector("#post-caption-input");

const previewModal = document.querySelector("#preview-modal");
const previewImageEl = previewModal.querySelector(".modal__image");
const previewCaptionEl = previewModal.querySelector(".modal__caption");
const previewCloseBtn = previewModal.querySelector(".modal__close-btn");

const avatarContainer = document.querySelector(".profile__avatar-container");
const editAvatarModal = document.querySelector("#edit-avatar-modal");
const editAvatarForm = document.querySelector("#edit-avatar-form");
const avatarInput = document.querySelector("#avatar-input");
const editAvatarCloseBtn = editAvatarModal.querySelector(".modal__close-btn");

const deleteConfirmModal = document.querySelector("#delete-confirm-modal");
const deleteConfirmCloseBtn =
  deleteConfirmModal.querySelector(".modal__close-btn");
const confirmDeleteBtn = document.querySelector("#confirm-delete-btn");
const cancelDeleteBtn = document.querySelector("#cancel-delete-btn");

// -------------------- Helper: Normalize card --------------------
function normalizeCard(card) {
  const c = Object.assign({}, card);

  // Ensure _id exists
  c._id = c._id || c.id || null;

  // Normalize owner to object {_id: ...}
  if (!c.owner || typeof c.owner === "string") {
    c.owner = { _id: c.owner || currentUserId };
  }

  // Normalize likes to array of objects with _id
  if (Array.isArray(c.likes)) {
    c.likes = c.likes
      .map((l) => {
        if (!l) return null;
        if (typeof l === "string") return { _id: l };
        if (l._id) return l;
        return { _id: l.id || null };
      })
      .filter(Boolean);
  } else if (typeof c.isLiked === "boolean") {
    c.likes = c.isLiked ? [{ _id: currentUserId }] : [];
  } else {
    c.likes = [];
  }

  return c;
}

// -------------------- Helper Functions --------------------
function openModal(modal) {
  modal.classList.add("modal_is-opened");
}

function closeModal(modal) {
  modal.classList.remove("modal_is-opened");
}

// -------------------- Card Creation --------------------

function createCard(rawCardData) {
  const cardData = normalizeCard(rawCardData);

  const template = document
    .querySelector("#card-template")
    .content.querySelector(".card");
  const cardElement = template.cloneNode(true);

  cardElement.dataset.id = cardData._id;

  const cardImageEl = cardElement.querySelector(".card__image");
  const cardTitleEl = cardElement.querySelector(".card__title");
  const likeBtnEl = cardElement.querySelector(".card__like-btn");
  const deleteBtnEl = cardElement.querySelector(".card__delete-btn");

  cardImageEl.src = cardData.link;
  cardImageEl.alt = cardData.name;
  cardTitleEl.textContent = cardData.name;

  // -------------------- Likes (initialize UI) --------------------
  const isLiked = cardData.likes.some((l) => l._id === currentUserId);
  if (isLiked) likeBtnEl.classList.add("card__like-btn_active");

  // -------------------- Like / Unlike handler --------------------
  likeBtnEl.addEventListener("click", () => {
    if (likeBtnEl.disabled) return;
    likeBtnEl.disabled = true;

    const currentlyLiked = likeBtnEl.classList.contains(
      "card__like-btn_active"
    );
    const request = currentlyLiked
      ? api.unlikeCard(cardData._id)
      : api.likeCard(cardData._id);

    request
      .then((res) => {
        // Normalize response
        const updated = normalizeCard(res);

        // Update UI based on server data
        const nowLiked = updated.likes.some((l) => l._id === currentUserId);
        likeBtnEl.classList.toggle("card__like-btn_active", nowLiked);

        // Update local cardData for future interactions
        cardData.likes = updated.likes;
      })
      .catch((err) => console.error("Error updating like:", err))
      .finally(() => {
        likeBtnEl.disabled = false;
      });
  });

  // -------------------- Preview --------------------
  cardImageEl.addEventListener("click", () => {
    previewImageEl.src = cardData.link;
    previewImageEl.alt = cardData.name;
    previewCaptionEl.textContent = cardData.name;
    openModal(previewModal);
  });

  // -------------------- Delete Button --------------------
  if (cardData.owner._id === currentUserId) {
    deleteBtnEl.style.display = "block";
    deleteBtnEl.style.backgroundImage = `url(${deleteIcon})`;

    deleteBtnEl.addEventListener("mouseenter", () => {
      deleteBtnEl.style.backgroundImage = `url(${deleteHoverIcon})`;
    });
    deleteBtnEl.addEventListener("mouseleave", () => {
      deleteBtnEl.style.backgroundImage = `url(${deleteIcon})`;
    });

    deleteBtnEl.addEventListener("click", () => {
      cardToDelete = cardElement;
      openModal(deleteConfirmModal);
    });
  } else {
    deleteBtnEl.style.display = "none";
  }

  return cardElement;
}

// -------------------- Load App Info --------------------
api
  .getAppInfo()
  .then(([user, cards]) => {
    currentUserId = user._id;
    profileNameEl.textContent = user.name;
    profileDescriptionEl.textContent = user.about;
    profileAvatar.src = user.avatar;

    cards.reverse().forEach((card) => cardsList.prepend(createCard(card)));
  })
  .catch((err) => console.error("Error loading app info:", err));

// -------------------- Profile Modal --------------------
editProfileBtn.addEventListener("click", () => {
  editProfileNameInput.value = profileNameEl.textContent;
  editProfileDescriptionInput.value = profileDescriptionEl.textContent;
  resetFormValidation(editProfileFormEl, settings);
  openModal(editProfileModal);
});

editProfileCloseBtn.addEventListener("click", () =>
  closeModal(editProfileModal)
);
editProfileModal.addEventListener("click", (e) => {
  if (e.target === editProfileModal) closeModal(editProfileModal);
});

editProfileFormEl.addEventListener("submit", (e) => {
  e.preventDefault();

  const submitBtn = editProfileFormEl.querySelector(".modal__submit-btn");
  renderLoading(submitBtn, true, "Save", "Saving...");

  api
    .editUserInfo({
      name: editProfileNameInput.value,
      about: editProfileDescriptionInput.value,
    })
    .then((updatedUser) => {
      profileNameEl.textContent = updatedUser.name;
      profileDescriptionEl.textContent = updatedUser.about;
      closeModal(editProfileModal);
    })
    .catch((err) => console.error("Error updating profile:", err))
    .finally(() => {
      renderLoading(submitBtn, false, "Save", "Saving...");
    });
});

// -------------------- New Card Modal --------------------
newPostBtn.addEventListener("click", () => openModal(newPostModal));
newPostCloseBtn.addEventListener("click", () => closeModal(newPostModal));
newPostModal.addEventListener("click", (e) => {
  if (e.target === newPostModal) closeModal(newPostModal);
});

newPostFormEl.addEventListener("submit", (e) => {
  e.preventDefault();

  const submitBtn = newPostFormEl.querySelector(".modal__submit-btn");
  renderLoading(submitBtn, true, "Create", "Creating...");

  const name = newPostCaptionInput.value.trim();
  const link = newPostImageInput.value.trim();
  if (!name || !link) return alert("Both fields are required");

  api
    .addCard({ name, link })
    .then((card) => {
      cardsList.prepend(createCard(card));
      console.log(`Card added: ${card.name} (ID: ${card._id})`);
      newPostFormEl.reset();
      toggleButtonState(
        [...newPostFormEl.querySelectorAll(settings.inputSelector)],
        submitBtn,
        settings
      );
      closeModal(newPostModal);
    })
    .catch((err) => console.error("Error adding card:", err))
    .finally(() => {
      renderLoading(submitBtn, false, "Create", "Creating...");
    });
});

// -------------------- Preview Modal --------------------
previewCloseBtn.addEventListener("click", () => closeModal(previewModal));
previewModal.addEventListener("click", (e) => {
  if (e.target === previewModal) closeModal(previewModal);
});

// -------------------- Avatar Modal --------------------
avatarContainer.addEventListener("click", () => {
  avatarInput.value = "";
  openModal(editAvatarModal);
});
editAvatarCloseBtn.addEventListener("click", () => closeModal(editAvatarModal));
editAvatarModal.addEventListener("click", (e) => {
  if (e.target === editAvatarModal) closeModal(editAvatarModal);
});

editAvatarForm.addEventListener("submit", (e) => {
  e.preventDefault();

  const submitBtn = editAvatarForm.querySelector(".modal__submit-btn_avatar");
  renderLoading(submitBtn, true, "Save", "Saving...");

  const url = avatarInput.value.trim();
  if (!url.startsWith("http")) return alert("Enter valid URL");
  api
    .editAvatar({ avatar: url })
    .then((user) => {
      profileAvatar.src = user.avatar;
      console.log(`Avatar updated: ${user.avatar}`);
      closeModal(editAvatarModal);
    })
    .catch((err) => console.error(err))
    .finally(() => {
      renderLoading(submitBtn, false, "Save", "Saving...");
    });
});

// -------------------- Delete Confirmation --------------------
deleteConfirmCloseBtn.addEventListener("click", () =>
  closeModal(deleteConfirmModal)
);
cancelDeleteBtn.addEventListener("click", () => closeModal(deleteConfirmModal));

confirmDeleteBtn.addEventListener("click", () => {
  if (!cardToDelete) return;

  const id = cardToDelete.dataset.id;
  console.log("Deleting card with ID:", id); // debug log

  renderLoading(confirmDeleteBtn, true, "Delete", "Deleting...");

  api
    .deleteCard(id)
    .then(() => {
      console.log(`Card deleted (ID: ${id})`);
      cardToDelete.remove();
      cardToDelete = null;
    })
    .catch((err) => console.error("Error deleting card:", err))
    .finally(() => {
      renderLoading(confirmDeleteBtn, false, "Yes", "Deleting...");
      closeModal(deleteConfirmModal);
    });
});

// -------------------- Enable Validation --------------------
enableValidation(settings);

// -------------------- Static Images --------------------
document.querySelector("#header-logo").src = logo;
document.querySelector("#profile-avatar").src = avatar;
document.querySelector("#profile-pencil").src = pencilIcon;
document.querySelector("#profile-edit-pencil").src = editPencilIcon;
document.querySelector("#profile-plus").src = plusIcon;
document.querySelector("#footer-logo").src = footerLogo;
