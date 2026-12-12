const Joi = require('joi');

const validateOrder = (data) => {
  const schema = Joi.object({
    total_amount: Joi.number().required(),
    payment_method: Joi.string().valid('online', 'cod').required(),
    shipping_address: Joi.object({
      full_name: Joi.string().required(),
      address: Joi.string().required(),
      city: Joi.string().required(),
      pincode: Joi.string().length(6).required()
    }).required(),
    items: Joi.array().items(Joi.object({
      medicine_id: Joi.string().uuid().required(),
      quantity: Joi.number().min(1).required(),
      price: Joi.number().required()
    })).min(1).required()
  });
  return schema.validate(data);
};

const validateAuth = (data) => {
  const schema = Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().min(6).required(),
    full_name: Joi.string().min(3),
    phone: Joi.string().pattern(/^[0-9]+$/)
  });
  return schema.validate(data);
};

module.exports = { validateOrder, validateAuth };
