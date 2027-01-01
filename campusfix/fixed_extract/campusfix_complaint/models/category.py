from odoo import fields, models


class CampusCategory(models.Model):
    _name = 'campusfix.category'
    _description = 'Complaint Category'
    _order = 'name'

    name = fields.Char(required=True)

    _name_unique = models.Constraint('UNIQUE(name)', 'This category already exists.')