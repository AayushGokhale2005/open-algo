-- Editorial taxonomy, not claims about specific videos. Confidence reflects editorial judgment.
INSERT INTO concepts VALUES
 ('computer-science','Computer Science','The study of computation, algorithms and information.','Open Algo editorial taxonomy',0.9),
 ('systems','Systems Programming','How operating systems, storage and distributed infrastructure work.','Open Algo editorial taxonomy',0.9),
 ('mathematics','Mathematics','The language of structure, quantity and proof.','Open Algo editorial taxonomy',0.9),
 ('machine-learning','Machine Learning','Algorithms that learn patterns from data.','Open Algo editorial taxonomy',0.9),
 ('neural-networks','Neural Networks','Models composed of connected, trainable transformations.','Open Algo editorial taxonomy',0.9),
 ('attention','Attention','Mechanisms that select and combine relevant representations.','Open Algo editorial taxonomy',0.9),
 ('transformers','Transformers','Neural architectures built around attention and feed-forward layers.','Open Algo editorial taxonomy',0.9),
 ('physics','Physics','Models of matter, energy and their interactions.','Open Algo editorial taxonomy',0.9),
 ('engineering','Engineering','Designing and building useful physical and computational systems.','Open Algo editorial taxonomy',0.9),
 ('history','History','Understanding the past through evidence and interpretation.','Open Algo editorial taxonomy',0.9),
 ('philosophy','Philosophy','Reasoned inquiry into knowledge, ethics and existence.','Open Algo editorial taxonomy',0.9),
 ('economics','Economics','The study of production, incentives and resource allocation.','Open Algo editorial taxonomy',0.9);
INSERT INTO concept_relationships VALUES
 ('mathematics','machine-learning','prerequisite','Open Algo editorial suggested learning order; not universal',0.8),
 ('computer-science','systems','prerequisite','Open Algo editorial suggested learning order; not universal',0.8),
 ('machine-learning','neural-networks','prerequisite','Open Algo editorial suggested learning order; not universal',0.85),
 ('neural-networks','attention','prerequisite','Open Algo editorial suggested learning order; not universal',0.8),
 ('attention','transformers','prerequisite','Open Algo editorial suggested learning order; not universal',0.85),
 ('mathematics','physics','related','Open Algo editorial taxonomy',0.9),
 ('physics','engineering','related','Open Algo editorial taxonomy',0.9),
 ('history','philosophy','related','Open Algo editorial taxonomy',0.7),
 ('philosophy','economics','related','Open Algo editorial taxonomy',0.7);
INSERT INTO topics SELECT id,name FROM concepts;
