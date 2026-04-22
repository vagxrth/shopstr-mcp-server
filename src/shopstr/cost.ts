type ProductMonetaryInfo = {
  price: number;
  shippingCost?: number;
};

export function calculateTotalCost(productMonetaryInfo: ProductMonetaryInfo) {
  const { price, shippingCost } = productMonetaryInfo;
  let total = price;
  total += shippingCost ? shippingCost : 0;
  return total;
}
