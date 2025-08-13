const mongoose = require('mongoose');

class DatabaseUtils {
  // Pagination helper
  static getPaginationOptions(page = 1, limit = 10, maxLimit = 100) {
    const normalizedPage = Math.max(1, parseInt(page));
    const normalizedLimit = Math.min(maxLimit, Math.max(1, parseInt(limit)));
    const skip = (normalizedPage - 1) * normalizedLimit;

    return {
      page: normalizedPage,
      limit: normalizedLimit,
      skip
    };
  }

  // Build sort options
  static buildSortOptions(sortBy = 'createdAt', sortOrder = 'desc') {
    const order = sortOrder.toLowerCase() === 'asc' ? 1 : -1;
    return { [sortBy]: order };
  }

  // Build search query
  static buildSearchQuery(searchTerm, searchFields = []) {
    if (!searchTerm || searchFields.length === 0) {
      return {};
    }

    const searchRegex = new RegExp(searchTerm, 'i');
    const searchConditions = searchFields.map(field => ({
      [field]: searchRegex
    }));

    return {
      $or: searchConditions
    };
  }

  // Build filter query
  static buildFilterQuery(filters = {}) {
    const query = {};

    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        if (Array.isArray(value)) {
          query[key] = { $in: value };
        } else if (typeof value === 'object' && value.hasOwnProperty('$gte')) {
          // Handle date ranges
          query[key] = value;
        } else {
          query[key] = value;
        }
      }
    });

    return query;
  }

  // Build date range query
  static buildDateRangeQuery(field, startDate, endDate) {
    const query = {};
    
    if (startDate || endDate) {
      query[field] = {};
      
      if (startDate) {
        query[field].$gte = new Date(startDate);
      }
      
      if (endDate) {
        query[field].$lte = new Date(endDate);
      }
    }

    return query;
  }

  // Aggregate pagination
  static async aggregateWithPagination(model, pipeline, page = 1, limit = 10) {
    const { skip, limit: normalizedLimit } = this.getPaginationOptions(page, limit);

    const aggregationPipeline = [
      ...pipeline,
      {
        $facet: {
          data: [
            { $skip: skip },
            { $limit: normalizedLimit }
          ],
          count: [
            { $count: 'total' }
          ]
        }
      }
    ];

    const result = await model.aggregate(aggregationPipeline);
    const data = result[0].data;
    const total = result[0].count[0]?.total || 0;

    return {
      data,
      pagination: {
        page: parseInt(page),
        limit: normalizedLimit,
        total,
        pages: Math.ceil(total / normalizedLimit)
      }
    };
  }

  // Transaction helper
  static async withTransaction(operations) {
    const session = await mongoose.startSession();
    
    try {
      return await session.withTransaction(async () => {
        return await operations(session);
      });
    } finally {
      await session.endSession();
    }
  }

  // Validate ObjectId
  static isValidObjectId(id) {
    return mongoose.Types.ObjectId.isValid(id);
  }

  // Convert to ObjectId
  static toObjectId(id) {
    return new mongoose.Types.ObjectId(id);
  }

  // Build lookup pipeline for population
  static buildLookupPipeline(from, localField, foreignField, as, project = null) {
    const pipeline = [{
      $lookup: {
        from,
        localField,
        foreignField,
        as
      }
    }];

    if (project) {
      pipeline.push({
        $addFields: {
          [as]: {
            $map: {
              input: `$${as}`,
              as: 'item',
              in: project
            }
          }
        }
      });
    }

    return pipeline;
  }

  // Get unique values for a field
  static async getDistinctValues(model, field, query = {}) {
    return await model.distinct(field, query);
  }

  // Count documents with query
  static async countDocuments(model, query = {}) {
    return await model.countDocuments(query);
  }

  // Bulk operations helper
  static async bulkWrite(model, operations) {
    return await model.bulkWrite(operations);
  }

  // Index management
  static async createIndexes(model, indexes) {
    return await model.createIndexes(indexes);
  }

  // Text search helper
  static buildTextSearchQuery(searchTerm, filters = {}) {
    const query = { ...filters };
    
    if (searchTerm) {
      query.$text = { $search: searchTerm };
    }

    return query;
  }

  // Geospatial query helper
  static buildGeoNearQuery(longitude, latitude, maxDistance = 1000) {
    return {
      $near: {
        $geometry: {
          type: 'Point',
          coordinates: [longitude, latitude]
        },
        $maxDistance: maxDistance
      }
    };
  }

  // Soft delete helper
  static buildSoftDeleteQuery(includeDeleted = false) {
    return includeDeleted ? {} : { deletedAt: { $exists: false } };
  }
}

module.exports = DatabaseUtils;
