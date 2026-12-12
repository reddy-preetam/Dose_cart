const supabase = require('../config/supabase');

/**
 * @desc    Get all products with filtering, search, and pagination
 * @route   GET /api/products
 */
exports.getAllProducts = async (req, res, next) => {
  try {
    const { search, category, min_price, max_price, page = 1, limit = 12, sort = 'name' } = req.query;

    let query = supabase.from('products').select('*', { count: 'exact' });

    if (search) {
      query = query.or(`name.ilike.%${search}%,brand.ilike.%${search}%,description.ilike.%${search}%,type.ilike.%${search}%`);
    }
    if (category && category !== 'all') {
      query = query.eq('category', category);
    }
    if (min_price) query = query.gte('price', Number(min_price));
    if (max_price) query = query.lte('price', Number(max_price));

    const sortMap = {
      name: { column: 'name', ascending: true },
      price_asc: { column: 'price', ascending: true },
      price_desc: { column: 'price', ascending: false },
      rating: { column: 'rating', ascending: false },
    };
    const sortOpt = sortMap[sort] || sortMap.name;
    query = query.order(sortOpt.column, { ascending: sortOpt.ascending });

    const from = (Number(page) - 1) * Number(limit);
    const to = from + Number(limit) - 1;
    query = query.range(from, to);

    const { data, error, count } = await query;

    if (error) throw error;

    res.json({
      success: true,
      message: 'Products fetched successfully',
      data: {
        products: data,
        total: count,
        page: Number(page),
        pages: Math.ceil(count / Number(limit))
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all categories
 * @route   GET /api/products/categories
 */
exports.getCategories = async (req, res, next) => {
  try {
    const { data, error } = await supabase.from('products').select('category');
    if (error) throw error;

    const categories = [...new Set(data.map(m => m.category).filter(Boolean))].sort();
    res.json({
      success: true,
      message: 'Categories fetched successfully',
      data: categories
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get featured products
 * @route   GET /api/products/featured
 */
exports.getFeaturedProducts = async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('rating', { ascending: false })
      .limit(8);

    if (error) throw error;
    res.json({
      success: true,
      message: 'Featured products fetched successfully',
      data: data
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single product detail
 * @route   GET /api/products/:id
 */
exports.getProductById = async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (error) throw error;
    if (!data) return res.status(404).json({ success: false, message: 'Product not found' });

    const product = data;

    const { data: related } = await supabase
      .from('products')
      .select('*')
      .eq('category', product.category)
      .neq('id', product.id)
      .limit(4);

    res.json({
      success: true,
      message: 'Product details fetched successfully',
      data: { product, related: related || [] }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Add new product (Admin)
 * @route   POST /api/products
 */
exports.addProduct = async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('products')
      .insert([req.body])
      .select()
      .maybeSingle();

    if (error) throw error;
    res.status(201).json({
      success: true,
      message: 'Product added successfully',
      data: data
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update product (Admin)
 * @route   PUT /api/products/:id
 */
exports.updateProduct = async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('products')
      .update(req.body)
      .eq('id', req.params.id)
      .select()
      .maybeSingle();

    if (error) throw error;
    res.json({
      success: true,
      message: 'Product updated successfully',
      data: data
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete product (Admin)
 * @route   DELETE /api/products/:id
 */
exports.deleteProduct = async (req, res, next) => {
  try {
    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', req.params.id);

    if (error) throw error;
    res.json({
      success: true,
      message: 'Product deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};
