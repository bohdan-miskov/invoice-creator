import { generateDocx } from "./docxGenerator";
import {
  addProductRow,
  chooseDirectory,
  deleteLastProductRow,
  initInvoiceDate,
  loadInvoiceNumber,
  toggleDiscountInputs,
  updateProductDatalist,
} from "./storage";

initInvoiceDate();
updateProductDatalist();
document.querySelector('input[name="invoiceNumber"]').value =
  loadInvoiceNumber();

// Події
document.getElementById("addRowBtn").addEventListener("click", addProductRow);
document
  .getElementById("deleteLastRowBtn")
  .addEventListener("click", deleteLastProductRow);
document
  .getElementById("hasDiscountCheckbox")
  .addEventListener("change", (e) => toggleDiscountInputs(e.target.checked));
document
  .getElementById("chooseDirBtn")
  .addEventListener("click", chooseDirectory);
document.getElementById("invoiceForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  await generateDocx(e.target);
});

addProductRow();
