{
    'name': 'CampusFix',
    'version': '20.0.1.0.0',
    'category': 'Services',
    'summary': 'Campus complaint tracking',
    'author': 'CampusFix Team',
    'depends': ['mail'],
    'data': [
        'security/groups.xml',
        'security/ir.access.csv',
        'data/data.xml',
        'views/complaint_views.xml',
        'views/menu_views.xml',
        'views/website_views.xml',
        'views/website_menu.xml',
    ],
    'demo': [
        'demo/demo.xml',
    ],
    'application': True,
    'license': 'LGPL-3',
}